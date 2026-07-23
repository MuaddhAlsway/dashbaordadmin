import { NextResponse } from "next/server";
import { db } from "@/db";
import { hashPassword } from "@/lib/password";
import { createUserSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validated = createUserSchema.extend({ confirmPassword: createUserSchema.shape.password }).safeParse({
      ...body,
      confirmPassword: body.password,
      role: body.role || "SUPPORT",
    });

    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.issues[0].message },
        { status: 400 }
      );
    }

    const existingUser = await db.user.findUnique({
      where: { email: validated.data.email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "User with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(validated.data.password);

    const user = await db.user.create({
      data: {
        name: validated.data.name,
        email: validated.data.email,
        passwordHash,
        role: validated.data.role || "SUPPORT",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
