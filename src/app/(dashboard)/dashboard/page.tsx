"use client";

import React from "react";
import {
  Users,
  Shield,
  AlertTriangle,
  Activity,
  Clock,
  Server,
  TrendingUp,
  Eye,
  Lock,
  UserCheck,
  Globe,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const stats = [
  {
    title: "Total Users",
    value: "1,247",
    change: "+12%",
    icon: Users,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
  },
  {
    title: "Active Sessions",
    value: "89",
    change: "+5%",
    icon: Activity,
    color: "text-green-500",
    bgColor: "bg-green-500/10",
  },
  {
    title: "Failed Logins Today",
    value: "23",
    change: "-18%",
    icon: AlertTriangle,
    color: "text-red-500",
    bgColor: "bg-red-500/10",
  },
  {
    title: "Security Alerts",
    value: "3",
    change: "New",
    icon: Shield,
    color: "text-yellow-500",
    bgColor: "bg-yellow-500/10",
  },
];

const recentActivity = [
  { action: "User Login", user: "John Smith", time: "2 min ago", status: "success" as const },
  { action: "Password Changed", user: "Sarah Connor", time: "15 min ago", status: "success" as const },
  { action: "Failed Login Attempt", user: "unknown@test.com", time: "22 min ago", status: "failed" as const },
  { action: "Role Updated", user: "Admin", time: "1 hr ago", status: "success" as const },
  { action: "User Created", user: "Mike Wilson", time: "2 hrs ago", status: "success" as const },
  { action: "Session Revoked", user: "Admin", time: "3 hrs ago", status: "warning" as const },
  { action: "2FA Enabled", user: "Jane Doe", time: "4 hrs ago", status: "success" as const },
  { action: "Settings Updated", user: "Admin", time: "5 hrs ago", status: "success" as const },
];

const systemStatus = [
  { name: "Authentication", status: "operational", icon: Lock },
  { name: "Database", status: "operational", icon: Server },
  { name: "API Gateway", status: "operational", icon: Globe },
  { name: "Audit System", status: "operational", icon: Eye },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Security overview and system status
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <div className={`${stat.bgColor} rounded-lg p-2`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">
                <span className="text-green-500">{stat.change}</span> from last month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Recent Activity
            </CardTitle>
            <CardDescription>Latest security and audit events</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((activity, i) => (
                <div key={i} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className={`h-2 w-2 rounded-full ${
                      activity.status === "success" ? "bg-green-500" :
                      activity.status === "failed" ? "bg-red-500" : "bg-yellow-500"
                    }`} />
                    <div>
                      <p className="text-sm font-medium">{activity.action}</p>
                      <p className="text-xs text-muted-foreground">{activity.user}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant={
                      activity.status === "success" ? "default" :
                      activity.status === "failed" ? "destructive" : "secondary"
                    } className="text-xs">
                      {activity.status}
                    </Badge>
                    <p className="mt-1 text-xs text-muted-foreground">{activity.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-4 w-4" />
              System Status
            </CardTitle>
            <CardDescription>All systems operational</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {systemStatus.map((system) => (
              <div key={system.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <system.icon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{system.name}</span>
                </div>
                <Badge variant="default" className="bg-green-500 hover:bg-green-600 text-xs">
                  {system.status}
                </Badge>
              </div>
            ))}

            <div className="mt-4 rounded-lg bg-muted p-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium">Security Score: 87/100</span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-background">
                <div className="h-2 w-[87%] rounded-full bg-green-500" />
              </div>
            </div>

            <div className="rounded-lg bg-muted p-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Last Password Change</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">2 days ago by John Smith</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
