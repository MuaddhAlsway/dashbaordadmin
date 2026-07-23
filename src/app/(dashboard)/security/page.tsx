"use client";

import React, { useEffect, useState } from "react";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Key,
  AlertTriangle,
  Lock,
  Eye,
  Monitor,
  Globe,
  Zap,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  Wifi,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";

const securityScoreFactors = [
  { label: "Two-Factor Authentication", enabled: true, weight: 25 },
  { label: "Strong Password", enabled: true, weight: 20 },
  { label: "Recent Password Change", enabled: true, weight: 15 },
  { label: "Active Sessions Limited", enabled: true, weight: 15 },
  { label: "No Failed Login Attempts", enabled: false, weight: 10 },
  { label: "Security Alerts Resolved", enabled: true, weight: 15 },
];

const activeSessions = [
  { id: "1", device: "Chrome on Windows 11", ip: "192.168.1.100", location: "New York, US", lastActive: "2 min ago", current: true },
  { id: "2", device: "Safari on iPhone 15", ip: "192.168.1.101", location: "New York, US", lastActive: "1 hr ago", current: false },
  { id: "3", device: "Firefox on Ubuntu", ip: "10.0.0.50", location: "London, UK", lastActive: "3 days ago", current: false },
];

const recentLogins = [
  { date: "2026-07-22 10:30", ip: "192.168.1.100", device: "Chrome on Windows 11", status: "success" },
  { date: "2026-07-22 09:15", ip: "192.168.1.100", device: "Chrome on Windows 11", status: "success" },
  { date: "2026-07-21 22:00", ip: "192.168.1.101", device: "Safari on iPhone 15", status: "success" },
  { date: "2026-07-21 14:30", ip: "45.33.32.156", device: "Unknown", status: "failed" },
  { date: "2026-07-20 08:00", ip: "192.168.1.100", device: "Chrome on Windows 11", status: "success" },
];

const threatEvents = [
  { type: "SQL Injection Attempt", severity: "CRITICAL", ip: "45.33.32.156", time: "2 min ago", blocked: true },
  { type: "XSS Attack Attempt", severity: "CRITICAL", ip: "103.45.67.89", time: "15 min ago", blocked: true },
  { type: "Brute Force Login", severity: "HIGH", ip: "198.51.100.23", time: "1 hr ago", blocked: true },
  { type: "Scanner Detected (Nmap)", severity: "MEDIUM", ip: "203.0.113.45", time: "2 hrs ago", blocked: true },
  { type: "Rate Limit Exceeded", severity: "HIGH", ip: "45.33.32.156", time: "3 hrs ago", blocked: true },
  { type: "Path Traversal Attempt", severity: "CRITICAL", ip: "103.45.67.89", time: "5 hrs ago", blocked: true },
];

const securityLayers = [
  { name: "Cloudflare WAF", status: "active", icon: Shield, description: "Web Application Firewall filtering malicious requests" },
  { name: "Turnstile CAPTCHA", status: "active", icon: Lock, description: "Bot detection on login and sensitive endpoints" },
  { name: "Rate Limiting", status: "active", icon: Zap, description: "IP-based and user-based request throttling" },
  { name: "CSRF Protection", status: "active", icon: ShieldCheck, description: "Double-submit cookie pattern for form protection" },
  { name: "Intrusion Detection", status: "active", icon: Eye, description: "Real-time threat pattern recognition and escalation" },
  { name: "WAF Request Filter", status: "active", icon: Filter, description: "SQL injection, XSS, path traversal blocking" },
  { name: "Field Encryption", status: "active", icon: Key, description: "AES-256-GCM encryption for sensitive data at rest" },
  { name: "Geo Blocking", status: "configured", icon: Globe, description: "Country-based access restrictions" },
  { name: "Security Headers", status: "active", icon: ShieldAlert, description: "HSTS, CSP, X-Frame-Options, COOP/COEP/CORP" },
  { name: "Session Management", status: "active", icon: Monitor, description: "Secure HttpOnly cookies with expiration" },
];

export default function SecurityPage() {
  const securityScore = 92;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Security Center</h1>
        <p className="text-muted-foreground">
          High-security monitoring, threat detection, and access management
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-green-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Security Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-500">{securityScore}/100</div>
            <p className="text-xs text-muted-foreground">High security posture</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Threats Blocked Today</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-500">47</div>
            <p className="text-xs text-muted-foreground">All automatically mitigated</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Active Security Layers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-500">10</div>
            <p className="text-xs text-muted-foreground">All operational</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Critical Events</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-500">3</div>
            <p className="text-xs text-muted-foreground">All blocked by WAF</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-green-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-green-500" />
            Security Architecture
          </CardTitle>
          <CardDescription>All active defense layers protecting this application</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            {securityLayers.map((layer) => (
              <div key={layer.name} className="flex items-center justify-between rounded-lg border p-3">
                <div className="flex items-center gap-3">
                  <div className={`rounded-lg p-2 ${layer.status === "active" ? "bg-green-500/10" : "bg-amber-500/10"}`}>
                    <layer.icon className={`h-4 w-4 ${layer.status === "active" ? "text-green-500" : "text-amber-500"}`} />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{layer.name}</p>
                    <p className="text-xs text-muted-foreground">{layer.description}</p>
                  </div>
                </div>
                <Badge variant={layer.status === "active" ? "default" : "secondary"} className={
                  layer.status === "active" ? "bg-green-500/10 text-green-500" : ""
                }>
                  {layer.status}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="threats">
        <TabsList>
          <TabsTrigger value="threats">Threat Monitor</TabsTrigger>
          <TabsTrigger value="2fa">Two-Factor Auth</TabsTrigger>
          <TabsTrigger value="sessions">Active Sessions</TabsTrigger>
          <TabsTrigger value="logins">Login History</TabsTrigger>
          <TabsTrigger value="score">Security Score</TabsTrigger>
        </TabsList>

        <TabsContent value="threats" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                Real-Time Threat Monitor
              </CardTitle>
              <CardDescription>Live threat detection with automatic blocking</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Threat Type</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Source IP</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {threatEvents.map((event, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{event.type}</TableCell>
                      <TableCell>
                        <Badge variant={
                          event.severity === "CRITICAL" ? "destructive" :
                          event.severity === "HIGH" ? "default" : "secondary"
                        }>
                          {event.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{event.ip}</TableCell>
                      <TableCell className="text-muted-foreground">{event.time}</TableCell>
                      <TableCell>
                        <Badge variant="default" className="bg-green-500/10 text-green-500">
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Blocked
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="2fa" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                Two-Factor Authentication
              </CardTitle>
              <CardDescription>Manage 2FA settings and backup codes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="flex items-center gap-3">
                  <Smartphone className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-medium">Authenticator App (TOTP)</p>
                    <p className="text-sm text-muted-foreground">Google Authenticator, Authy, 1Password</p>
                  </div>
                </div>
                <Badge variant="default" className="bg-green-500">Enabled</Badge>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="flex items-center gap-3">
                  <ShieldAlert className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Backup Recovery Codes</p>
                    <p className="text-sm text-muted-foreground">6 of 8 codes remaining</p>
                  </div>
                </div>
                <Button variant="outline" size="sm">Regenerate</Button>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-amber-500" />
                  <div>
                    <p className="font-medium">2FA Enforcement</p>
                    <p className="text-sm text-muted-foreground">Required for Super Admin role</p>
                  </div>
                </div>
                <Badge variant="secondary">Enforced</Badge>
              </div>

              <Alert>
                <Lock className="h-4 w-4" />
                <AlertDescription>
                  Two-factor authentication adds an extra layer of security. Even if your password is compromised,
                  attackers cannot access your account without the verification code.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Monitor className="h-5 w-5" />
                    Active Sessions
                  </CardTitle>
                  <CardDescription>Manage your active login sessions</CardDescription>
                </div>
                <Button variant="destructive" size="sm">Revoke All</Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeSessions.map((session) => (
                <div key={session.id} className="flex items-center justify-between rounded-lg border p-4">
                  <div className="flex items-center gap-3">
                    <div className={`rounded-lg p-2 ${session.current ? "bg-green-500/10" : "bg-muted"}`}>
                      {session.current ? (
                        <Lock className="h-4 w-4 text-green-500" />
                      ) : (
                        <Globe className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{session.device}</p>
                        {session.current && <Badge className="bg-green-500/10 text-green-500 text-[10px]">Current</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {session.ip} &middot; {session.location} &middot; {session.lastActive}
                      </p>
                    </div>
                  </div>
                  {!session.current && (
                    <Button variant="ghost" size="sm" className="text-destructive">Revoke</Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logins" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Login History
              </CardTitle>
              <CardDescription>Track login activity and locations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentLogins.map((login, i) => (
                  <div key={i} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <div className={`h-2 w-2 rounded-full ${login.status === "success" ? "bg-green-500" : "bg-red-500"}`} />
                      <div>
                        <p className="text-sm font-medium">{login.device}</p>
                        <p className="text-xs text-muted-foreground">
                          {login.ip} &middot; {login.date}
                        </p>
                      </div>
                    </div>
                    <Badge variant={login.status === "success" ? "default" : "destructive"}>
                      {login.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="score" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-green-500" />
                Security Score Breakdown
              </CardTitle>
              <CardDescription>Detailed analysis of your security posture</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-center py-4">
                <div className="text-center">
                  <div className="text-6xl font-bold text-green-500">{securityScore}</div>
                  <p className="text-sm text-muted-foreground">/ 100</p>
                  <Badge className="mt-2 bg-green-500/10 text-green-500">High Security</Badge>
                </div>
              </div>
              <Separator />
              <div className="space-y-3">
                {securityScoreFactors.map((factor) => (
                  <div key={factor.label} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {factor.enabled ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-500" />
                      )}
                      <span className="text-sm">{factor.label}</span>
                    </div>
                    <span className="text-sm font-medium">
                      +{factor.weight} pts
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wifi className="h-5 w-5" />
            Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            <Button variant="outline" className="h-16 flex-col gap-1">
              <Key className="h-4 w-4" />
              <span className="text-xs">Change Password</span>
            </Button>
            <Button variant="outline" className="h-16 flex-col gap-1">
              <Smartphone className="h-4 w-4" />
              <span className="text-xs">Setup 2FA</span>
            </Button>
            <Button variant="outline" className="h-16 flex-col gap-1">
              <Monitor className="h-4 w-4" />
              <span className="text-xs">Revoke Sessions</span>
            </Button>
            <Button variant="outline" className="h-16 flex-col gap-1">
              <Globe className="h-4 w-4" />
              <span className="text-xs">Geo Settings</span>
            </Button>
            <Button variant="outline" className="h-16 flex-col gap-1 text-destructive border-destructive/30 hover:bg-destructive/10">
              <ShieldAlert className="h-4 w-4" />
              <span className="text-xs">Lockdown</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
