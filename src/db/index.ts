import { createClient } from "@libsql/client/http";
import type { Client } from "@libsql/client";

let client: Client | null = null;

function getClient(): Client {
  if (!client) {
    const url = process.env.DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;
    if (!url) throw new Error("DATABASE_URL is required");
    client = createClient({ url, authToken: authToken || undefined });
  }
  return client;
}

function cuid(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  const arr = new Uint8Array(24);
  if (typeof globalThis.crypto !== "undefined") {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 24; i++) arr[i] = Math.floor(Math.random() * 36);
  }
  for (let i = 0; i < 24; i++) id += chars[arr[i] % chars.length];
  return id;
}

function toSqlValue(v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "boolean") return v ? 1 : 0;
  return v;
}

function parseRow(row: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k.endsWith("_at") || k.endsWith("At") || k === "createdAt" || k === "updatedAt" || k === "expiresAt" || k === "lockedUntil" || k === "lastPasswordChange" || k === "lastActiveAt") {
      if (v && typeof v === "string") {
        result[k] = new Date(v);
      } else {
        result[k] = v;
      }
    } else if (k === "isActive" || k === "resolved" || k === "twoFactorEnabled") {
      result[k] = v === 1 || v === true;
    } else {
      result[k] = v;
    }
  }
  return result;
}

function buildWhereClauses(
  where: Record<string, unknown>,
  params: unknown[]
): string {
  const clauses: string[] = [];

  for (const [key, value] of Object.entries(where)) {
    if (key === "OR" && Array.isArray(value)) {
      const orClauses: string[] = [];
      for (const condition of value) {
        for (const [field, fieldVal] of Object.entries(condition as Record<string, unknown>)) {
          if (fieldVal && typeof fieldVal === "object" && "contains" in (fieldVal as Record<string, unknown>)) {
            params.push(`%${(fieldVal as Record<string, unknown>).contains}%`);
            orClauses.push(`${field} LIKE ?`);
          } else if (fieldVal && typeof fieldVal === "object" && "gte" in (fieldVal as Record<string, unknown>)) {
            params.push(toSqlValue((fieldVal as Record<string, unknown>).gte));
            orClauses.push(`${field} >= ?`);
          } else if (fieldVal && typeof fieldVal === "object" && "lte" in (fieldVal as Record<string, unknown>)) {
            params.push(toSqlValue((fieldVal as Record<string, unknown>).lte));
            orClauses.push(`${field} <= ?`);
          } else if (fieldVal && typeof fieldVal === "object" && "gt" in (fieldVal as Record<string, unknown>)) {
            params.push(toSqlValue((fieldVal as Record<string, unknown>).gt));
            orClauses.push(`${field} > ?`);
          } else if (fieldVal && typeof fieldVal === "object" && "lt" in (fieldVal as Record<string, unknown>)) {
            params.push(toSqlValue((fieldVal as Record<string, unknown>).lt));
            orClauses.push(`${field} < ?`);
          } else {
            params.push(toSqlValue(fieldVal));
            orClauses.push(`${field} = ?`);
          }
        }
      }
      if (orClauses.length > 0) {
        clauses.push(`(${orClauses.join(" OR ")})`);
      }
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>;
      if ("gte" in obj) {
        params.push(toSqlValue(obj.gte));
        clauses.push(`${key} >= ?`);
      }
      if ("lte" in obj) {
        params.push(toSqlValue(obj.lte));
        clauses.push(`${key} <= ?`);
      }
      if ("gt" in obj) {
        params.push(toSqlValue(obj.gt));
        clauses.push(`${key} > ?`);
      }
      if ("lt" in obj) {
        params.push(toSqlValue(obj.lt));
        clauses.push(`${key} < ?`);
      }
      if ("contains" in obj) {
        params.push(`%${obj.contains}%`);
        clauses.push(`${key} LIKE ?`);
      }
    } else {
      params.push(toSqlValue(value));
      clauses.push(`${key} = ?`);
    }
  }

  return clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
}

const USER_COLUMNS = "id, email, name, passwordHash, role, avatar, isActive, twoFactorEnabled, twoFactorSecret, backupCodes, lastPasswordChange, lastLoginAt, failedLoginAttempts, lockedUntil, createdAt, updatedAt";
const USER_SAFE_COLUMNS = "id, name, email, role, isActive, twoFactorEnabled, lastLoginAt, createdAt";
const AUDIT_COLUMNS = "id, userId, action, resource, resourceId, details, ipAddress, userAgent, status, createdAt";
const SECURITY_COLUMNS = "id, userId, type, severity, description, ipAddress, userAgent, metadata, resolved, createdAt";

async function query(sql: string, args?: unknown[]) {
  const c = getClient();
  const result = await c.execute({ sql, args: args || [] });
  return result;
}

async function queryOne(sql: string, args?: unknown[]) {
  const rows = (await query(sql, args)).rows;
  return rows.length > 0 ? parseRow(rows[0] as Record<string, unknown>) : null;
}

async function queryMany(sql: string, args?: unknown[]) {
  const rows = (await query(sql, args)).rows;
  return rows.map((r) => parseRow(r as Record<string, unknown>));
}

interface WhereOptions {
  [key: string]: unknown;
  OR?: Array<Record<string, unknown>>;
}

function buildUserWhere(where?: WhereOptions) {
  const params: unknown[] = [];
  const clause = where && Object.keys(where).length > 0 ? buildWhereClauses(where, params) : "";
  return { clause, params };
}

const userDb = {
  async findUnique(args: { where: Record<string, unknown> }) {
    const { where } = args;
    const key = Object.keys(where)[0];
    const val = toSqlValue(where[key]);
    return queryOne(`SELECT ${USER_COLUMNS} FROM users WHERE ${key} = ?`, [val]);
  },

  async findMany(args?: {
    where?: WhereOptions;
    select?: Record<string, boolean>;
    orderBy?: Record<string, string>;
    skip?: number;
    take?: number;
  }) {
    const { clause, params } = buildUserWhere(args?.where);
    const columns = args?.select ? Object.keys(args.select).join(", ") : USER_COLUMNS;
    let sql = `SELECT ${columns} FROM users ${clause}`;
    if (args?.orderBy) {
      const [field, dir] = Object.entries(args.orderBy)[0];
      sql += ` ORDER BY ${field} ${dir?.toUpperCase() === "DESC" ? "DESC" : "ASC"}`;
    } else {
      sql += " ORDER BY createdAt DESC";
    }
    if (args?.take) {
      params.push(args.take);
      sql += ` LIMIT ?`;
    }
    if (args?.skip) {
      params.push(args.skip);
      sql += ` OFFSET ?`;
    }
    return queryMany(sql, params);
  },

  async count(args?: { where?: WhereOptions }) {
    const { clause, params } = buildUserWhere(args?.where);
    const result = await query(`SELECT COUNT(*) as count FROM users ${clause}`, params);
    return (result.rows[0] as Record<string, unknown>).count as number;
  },

  async create(args: { data: Record<string, unknown>; select?: Record<string, boolean> }) {
    const data = args.data;
    data.id = data.id || cuid();
    if (!data.createdAt) data.createdAt = new Date().toISOString();
    if (!data.updatedAt) data.updatedAt = new Date().toISOString();
    if (data.isActive === undefined) data.isActive = true;
    if (data.twoFactorEnabled === undefined) data.twoFactorEnabled = false;
    if (data.failedLoginAttempts === undefined) data.failedLoginAttempts = 0;

    const keys = Object.keys(data);
    const placeholders = keys.map(() => "?").join(", ");
    const values = keys.map((k) => toSqlValue(data[k]));

    await query(`INSERT INTO users (${keys.join(", ")}) VALUES (${placeholders})`, values);

    if (args.select) {
      const columns = Object.keys(args.select).join(", ");
      return queryOne(`SELECT ${columns} FROM users WHERE id = ?`, [data.id]);
    }
    return queryOne(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, [data.id]);
  },

  async update(args: {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
    select?: Record<string, boolean>;
  }) {
    const { where, data } = args;
    const whereKey = Object.keys(where)[0];
    const whereVal = toSqlValue(where[whereKey]);

    data.updatedAt = new Date().toISOString();
    const setClauses: string[] = [];
    const params: unknown[] = [];
    for (const [k, v] of Object.entries(data)) {
      setClauses.push(`${k} = ?`);
      params.push(toSqlValue(v));
    }
    params.push(whereVal);

    await query(`UPDATE users SET ${setClauses.join(", ")} WHERE ${whereKey} = ?`, params);

    if (args.select) {
      const columns = Object.keys(args.select).join(", ");
      return queryOne(`SELECT ${columns} FROM users WHERE ${whereKey} = ?`, [whereVal]);
    }
    return queryOne(`SELECT ${USER_COLUMNS} FROM users WHERE ${whereKey} = ?`, [whereVal]);
  },

  async upsert(args: {
    where: Record<string, unknown>;
    create: Record<string, unknown>;
    update: Record<string, unknown>;
  }) {
    const existing = await userDb.findUnique({ where: args.where });
    if (existing) {
      return userDb.update({ where: args.where, data: args.update });
    }
    return userDb.create({ data: { ...args.where, ...args.create } });
  },
};

const auditLogDb = {
  async create(args: { data: Record<string, unknown> }) {
    const data = args.data;
    data.id = data.id || cuid();
    if (!data.createdAt) data.createdAt = new Date().toISOString();
    if (!data.status) data.status = "SUCCESS";

    const keys = Object.keys(data);
    const placeholders = keys.map(() => "?").join(", ");
    const values = keys.map((k) => toSqlValue(data[k]));

    await query(`INSERT INTO audit_logs (${keys.join(", ")}) VALUES (${placeholders})`, values);
    return queryOne(`SELECT ${AUDIT_COLUMNS} FROM audit_logs WHERE id = ?`, [data.id]);
  },

  async findMany(args: {
    where?: WhereOptions;
    include?: Record<string, unknown>;
    orderBy?: Record<string, string>;
    skip?: number;
    take?: number;
  }) {
    const { clause, params } = args.where && Object.keys(args.where).length > 0
      ? { clause: buildWhereClauses(args.where, []), params: [] }
      : { clause: "", params: [] };

    const fullParams: unknown[] = [];
    const fullClause = args.where && Object.keys(args.where).length > 0
      ? buildWhereClauses(args.where, fullParams)
      : "";

    let sql = `SELECT a.*${args.include ? ", u.id as user_id, u.name as user_name, u.email as user_email, u.role as user_role" : ""} FROM audit_logs a${args.include ? " LEFT JOIN users u ON a.userId = u.id" : ""} ${fullClause}`;

    if (args.orderBy) {
      const [field, dir] = Object.entries(args.orderBy)[0];
      sql += ` ORDER BY a.${field} ${dir?.toUpperCase() === "DESC" ? "DESC" : "ASC"}`;
    } else {
      sql += " ORDER BY a.createdAt DESC";
    }
    if (args.take) {
      fullParams.push(args.take);
      sql += " LIMIT ?";
    }
    if (args.skip) {
      fullParams.push(args.skip);
      sql += " OFFSET ?";
    }

    const rows = await queryMany(sql, fullParams);
    return rows.map((r) => {
      const log: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) {
        if (k.startsWith("user_")) {
          if (!log.user) log.user = {};
          (log.user as Record<string, unknown>)[k.replace("user_", "")] = v;
        } else {
          log[k] = v;
        }
      }
      if (args.include && !log.user) log.user = null;
      return log;
    });
  },

  async count(args?: { where?: WhereOptions }) {
    const fullParams: unknown[] = [];
    const clause = args?.where && Object.keys(args.where).length > 0
      ? buildWhereClauses(args.where, fullParams)
      : "";
    const result = await query(`SELECT COUNT(*) as count FROM audit_logs ${clause}`, fullParams);
    return (result.rows[0] as Record<string, unknown>).count as number;
  },
};

const securityEventDb = {
  async create(args: { data: Record<string, unknown> }) {
    const data = args.data;
    data.id = data.id || cuid();
    if (!data.createdAt) data.createdAt = new Date().toISOString();
    if (data.resolved === undefined) data.resolved = false;
    if (!data.severity) data.severity = "INFO";

    const keys = Object.keys(data);
    const placeholders = keys.map(() => "?").join(", ");
    const values = keys.map((k) => toSqlValue(data[k]));

    await query(`INSERT INTO security_events (${keys.join(", ")}) VALUES (${placeholders})`, values);
    return queryOne(`SELECT ${SECURITY_COLUMNS} FROM security_events WHERE id = ?`, [data.id]);
  },

  async findMany(args?: {
    where?: WhereOptions;
    orderBy?: Record<string, string>;
    take?: number;
  }) {
    const fullParams: unknown[] = [];
    const clause = args?.where && Object.keys(args.where).length > 0
      ? buildWhereClauses(args.where, fullParams)
      : "";

    let sql = `SELECT ${SECURITY_COLUMNS} FROM security_events ${clause}`;

    if (args?.orderBy) {
      const [field, dir] = Object.entries(args.orderBy)[0];
      sql += ` ORDER BY ${field} ${dir?.toUpperCase() === "DESC" ? "DESC" : "ASC"}`;
    } else {
      sql += " ORDER BY createdAt DESC";
    }
    if (args?.take) {
      fullParams.push(args.take);
      sql += " LIMIT ?";
    }

    return queryMany(sql, fullParams);
  },

  async count(args?: { where?: WhereOptions }) {
    const fullParams: unknown[] = [];
    const clause = args?.where && Object.keys(args.where).length > 0
      ? buildWhereClauses(args.where, fullParams)
      : "";
    const result = await query(`SELECT COUNT(*) as count FROM security_events ${clause}`, fullParams);
    return (result.rows[0] as Record<string, unknown>).count as number;
  },
};

const sessionDb = {
  async count(args?: { where?: WhereOptions }) {
    const fullParams: unknown[] = [];
    const clause = args?.where && Object.keys(args.where).length > 0
      ? buildWhereClauses(args.where, fullParams)
      : "";
    const result = await query(`SELECT COUNT(*) as count FROM sessions ${clause}`, fullParams);
    return (result.rows[0] as Record<string, unknown>).count as number;
  },
};

const rateLimitDb = {
  async findFirst(args: { where: WhereOptions }) {
    const fullParams: unknown[] = [];
    const clause = buildWhereClauses(args.where, fullParams);
    return queryOne(`SELECT * FROM rate_limits ${clause} LIMIT 1`, fullParams);
  },

  async create(args: { data: Record<string, unknown> }) {
    const data = args.data;
    data.id = data.id || cuid();

    const keys = Object.keys(data);
    const placeholders = keys.map(() => "?").join(", ");
    const values = keys.map((k) => toSqlValue(data[k]));

    await query(`INSERT INTO rate_limits (${keys.join(", ")}) VALUES (${placeholders})`, values);
    return queryOne(`SELECT * FROM rate_limits WHERE id = ?`, [data.id]);
  },

  async update(args: {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  }) {
    const { where, data } = args;
    const whereKey = Object.keys(where)[0];
    const whereVal = toSqlValue(where[whereKey]);

    const setClauses: string[] = [];
    const params: unknown[] = [];
    for (const [k, v] of Object.entries(data)) {
      setClauses.push(`${k} = ?`);
      params.push(toSqlValue(v));
    }
    params.push(whereVal);

    await query(`UPDATE rate_limits SET ${setClauses.join(", ")} WHERE ${whereKey} = ?`, params);
    return queryOne(`SELECT * FROM rate_limits WHERE ${whereKey} = ?`, [whereVal]);
  },

  async deleteMany(args: { where: WhereOptions }) {
    const fullParams: unknown[] = [];
    const clause = buildWhereClauses(args.where, fullParams);
    const result = await query(`DELETE FROM rate_limits ${clause}`, fullParams);
    return { count: result.rowsAffected };
  },
};

export const db = {
  user: userDb,
  auditLog: auditLogDb,
  securityEvent: securityEventDb,
  session: sessionDb,
  rateLimit: rateLimitDb,
  query,
  queryOne,
  queryMany,
  $disconnect: async () => {
    if (client) {
      client.close();
      client = null;
    }
  },
};
