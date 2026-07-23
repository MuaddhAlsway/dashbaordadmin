"use client";

import React, { useState } from "react";
import {
  ScrollText,
  Download,
  Filter,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Info,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, getRoleBadgeColor } from "@/lib/utils";

const mockLogs = [
  { id: "1", user: "John Smith", role: "SUPER_ADMIN", action: "LOGIN", details: "Successful login", ip: "192.168.1.100", device: "Chrome on Windows", status: "SUCCESS", timestamp: "2026-07-22T10:30:00Z" },
  { id: "2", user: "Sarah Connor", role: "ADMIN", action: "PASSWORD_CHANGE", details: "Password changed successfully", ip: "192.168.1.101", device: "Safari on iPhone", status: "SUCCESS", timestamp: "2026-07-22T10:15:00Z" },
  { id: "3", user: "Unknown", role: "-", action: "FAILED_LOGIN", details: "Invalid password (attempt 3/5)", ip: "45.33.32.156", device: "Unknown", status: "FAILED", timestamp: "2026-07-22T10:08:00Z" },
  { id: "4", user: "Admin", role: "SUPER_ADMIN", action: "ROLE_CHANGE", details: "Changed role of Mike Wilson from EDITOR to MANAGER", ip: "192.168.1.100", device: "Chrome on Windows", status: "SUCCESS", timestamp: "2026-07-22T09:45:00Z" },
  { id: "5", user: "Admin", role: "SUPER_ADMIN", action: "USER_CREATE", details: "Created user jane@example.com", ip: "192.168.1.100", device: "Chrome on Windows", status: "SUCCESS", timestamp: "2026-07-22T09:30:00Z" },
  { id: "6", user: "Unknown", role: "-", action: "FAILED_LOGIN", details: "Rate limit exceeded", ip: "45.33.32.156", device: "Unknown", status: "BLOCKED", timestamp: "2026-07-22T09:22:00Z" },
  { id: "7", user: "Jane Doe", role: "EDITOR", action: "TWO_FA_ENABLE", details: "2FA enabled via authenticator app", ip: "192.168.1.102", device: "Firefox on Ubuntu", status: "SUCCESS", timestamp: "2026-07-22T09:00:00Z" },
  { id: "8", user: "Admin", role: "SUPER_ADMIN", action: "SETTINGS_UPDATE", details: "Updated session timeout to 60 minutes", ip: "192.168.1.100", device: "Chrome on Windows", status: "SUCCESS", timestamp: "2026-07-22T08:30:00Z" },
  { id: "9", user: "Mike Wilson", role: "MANAGER", action: "LOGOUT", details: "User logged out", ip: "192.168.1.103", device: "Chrome on macOS", status: "SUCCESS", timestamp: "2026-07-22T08:15:00Z" },
  { id: "10", user: "Unknown", role: "-", action: "FAILED_LOGIN", details: "User not found", ip: "103.45.67.89", device: "Unknown", status: "FAILED", timestamp: "2026-07-22T08:00:00Z" },
];

const actionIcons: Record<string, React.ReactNode> = {
  LOGIN: <CheckCircle className="h-4 w-4 text-green-500" />,
  LOGOUT: <Info className="h-4 w-4 text-blue-500" />,
  FAILED_LOGIN: <XCircle className="h-4 w-4 text-red-500" />,
  PASSWORD_CHANGE: <AlertTriangle className="h-4 w-4 text-amber-500" />,
  ROLE_CHANGE: <AlertTriangle className="h-4 w-4 text-purple-500" />,
  USER_CREATE: <CheckCircle className="h-4 w-4 text-green-500" />,
  USER_DELETE: <XCircle className="h-4 w-4 text-red-500" />,
  SETTINGS_UPDATE: <Info className="h-4 w-4 text-blue-500" />,
  TWO_FA_ENABLE: <CheckCircle className="h-4 w-4 text-green-500" />,
  TWO_FA_DISABLE: <AlertTriangle className="h-4 w-4 text-amber-500" />,
  SESSION_REVOKE: <AlertTriangle className="h-4 w-4 text-amber-500" />,
};

export default function AuditLogsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredLogs = mockLogs.filter((log) => {
    const matchesSearch =
      log.user.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.ip.includes(searchQuery);
    const matchesAction = actionFilter === "all" || log.action === actionFilter;
    const matchesStatus = statusFilter === "all" || log.status === statusFilter;
    return matchesSearch && matchesAction && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Audit Logs</h1>
          <p className="text-muted-foreground">
            Track all system actions and security events
          </p>
        </div>
        <Button variant="outline">
          <Download className="mr-2 h-4 w-4" />
          Export Logs
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Events Today</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">247</div>
            <p className="text-xs text-muted-foreground">+12% from yesterday</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Successful Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">224</div>
            <p className="text-xs text-muted-foreground">90.7% success rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Failed Attempts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">18</div>
            <p className="text-xs text-muted-foreground">5 blocked by rate limiter</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Security Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">3</div>
            <p className="text-xs text-muted-foreground">1 unresolved</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ScrollText className="h-5 w-5" />
                Activity Log
              </CardTitle>
              <CardDescription>Complete audit trail of all system events</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Input
                  placeholder="Search logs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-64"
                />
              </div>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-40">
                  <Filter className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="Action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="LOGIN">Login</SelectItem>
                  <SelectItem value="LOGOUT">Logout</SelectItem>
                  <SelectItem value="FAILED_LOGIN">Failed Login</SelectItem>
                  <SelectItem value="PASSWORD_CHANGE">Password Change</SelectItem>
                  <SelectItem value="ROLE_CHANGE">Role Change</SelectItem>
                  <SelectItem value="USER_CREATE">User Create</SelectItem>
                  <SelectItem value="SETTINGS_UPDATE">Settings Update</SelectItem>
                  <SelectItem value="TWO_FA_ENABLE">2FA Enable</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="SUCCESS">Success</SelectItem>
                  <SelectItem value="FAILED">Failed</SelectItem>
                  <SelectItem value="BLOCKED">Blocked</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Action</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>IP Address</TableHead>
                <TableHead>Device</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {actionIcons[log.action] || <Info className="h-4 w-4" />}
                      <span className="font-medium">{log.action.replace("_", " ")}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium">{log.user}</p>
                      {log.role !== "-" && (
                        <Badge className={`text-[10px] ${getRoleBadgeColor(log.role)}`}>
                          {log.role.replace("_", " ")}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                    {log.details}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{log.ip}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{log.device}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        log.status === "SUCCESS"
                          ? "default"
                          : log.status === "FAILED"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {log.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(log.timestamp)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
