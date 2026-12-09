import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Home,
  Layers,
  Compass,
  Briefcase,
  Wallet,
  MessageSquare,
  Sparkles,
  Building2,
  Users,
  CalendarCheck,
  Trophy,
  Gauge,
  Shield,
  LogOut,
  Loader2,
  ChevronDown,
  Settings,
  UserCheck,
  ShieldAlert,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UserRound,
  Lock,
  Check,
  Copy,
  Store,
  Hammer,
  Bell,
  GraduationCap,
  KeyRound,
  CreditCard,
  Palette,
  Edit3,
} from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { EcosystemSwitcher } from "@/components/site/EcosystemSwitcher";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  APPROVAL_REQUIRED_ROLES,
  ROLE_LABELS,
  SELF_ASSIGNABLE_ROLES,
  type AppRole,
  formatDot,
} from "@/lib/constants";
import { updateUserRoles } from "@/lib/user.functions";
import { listMyNotificationsFn, markNotificationReadFn } from "@/lib/findr.functions";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ProfileEditDialog } from "@/components/app/ProfileEditDialog";
import { PingAccountPanel } from "@/components/ping/PingAccountPanel";
import { SettingsGroupCard, SettingsRow } from "@/components/dot/WorkspacePrimitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWallet } from "@/hooks/use-dot-data";
import { StatusIndicator } from "@/components/dot/DotPrimitives";
import { isNativeCapacitorRuntime, requestNativePushPermissions } from "@/lib/mobile/capacitor";

interface NavItem {
  label: string;
  to: string;
  icon: typeof Home;
  matchPrefixes?: string[];
  roles?: AppRole[];
}

/**
 * Locked 5-tab mobile bottom dock & primary desktop navigation:
 * Home · Build · FINDR · Invest · Wallet
 * (DOT Learn removed — education and media distribution live on Ping.)
 */
const PRIMARY_NAV: NavItem[] = [
  { label: "Home", to: "/dashboard", icon: Home, matchPrefixes: ["/dashboard"] },
  {
    label: "Build",
    to: "/build",
    icon: Layers,
    matchPrefixes: [
      "/build",
      "/dot-build-programme",
      "/vantage",
      "/challenge",
      "/foundry",
      "/spotlight",
      "/pitchathons",
    ],
  },
  { label: "FINDR", to: "/findr", icon: Compass, matchPrefixes: ["/findr"] },
  {
    label: "Invest",
    to: "/invest",
    icon: Briefcase,
    matchPrefixes: ["/invest", "/investor", "/capital-partner"],
  },
  { label: "Wallet", to: "/wallet", icon: Wallet, matchPrefixes: ["/wallet"] },
];

const SECONDARY_NAV: NavItem[] = [
  { label: "DOT BUILD 2027", to: "/dot-build-programme", icon: Sparkles },
  { label: "AVA Readiness", to: "/vantage", icon: Gauge },
  { label: "Builders Challenge", to: "/challenge", icon: CalendarCheck },
  { label: "Spotlight", to: "/spotlight", icon: Sparkles },
  { label: "ARISE Foundry", to: "/foundry", icon: Building2 },
  { label: "Communities", to: "/explore-communities", icon: Users },
  {
    label: "Leader Hub",
    to: "/community",
    icon: Users,
    roles: ["community_leader", "admin", "super_admin"],
  },
  {
    label: "Capital Partners",
    to: "/capital-partner",
    icon: Building2,
    roles: ["capital_partner", "admin", "super_admin"],
  },
  {
    label: "Challenge Reporting",
    to: "/challenge-report",
    icon: Users,
    roles: ["community_leader", "admin", "super_admin"],
  },
  { label: "Pitchathons", to: "/pitchathons", icon: Trophy },
  { label: "Events", to: "/sessions", icon: CalendarCheck },
  { label: "BUILD Demo", to: "/demo", icon: Building2 },
  { label: "Leaderboards", to: "/leaderboards", icon: Trophy },
  { label: "Admin Control", to: "/admin", icon: Shield, roles: ["admin", "super_admin"] },
];

const MARKETPLACE_NAV: NavItem[] = [
  { label: "Store", to: "/store", icon: Store },
  { label: "Work", to: "/work", icon: Hammer },
];

function isNavActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.to) return true;
  if (item.matchPrefixes) {
    return item.matchPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
  }
  return false;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, roles, activeRole, switchActiveRole, loading, user, refresh } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [showRoleDialog, setShowRoleDialog] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [tempRoles, setTempRoles] = useState<AppRole[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false);
  const [showInboxDrawer, setShowInboxDrawer] = useState(false);
  const [showGriotDrawer, setShowGriotDrawer] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [copiedDotId, setCopiedDotId] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [showNavigation, setShowNavigation] = useState(false);
  const wallet = useWallet();

  const listNotifications = useServerFn(listMyNotificationsFn);
  const markRead = useServerFn(markNotificationReadFn);

  const notificationsQuery = useQuery({
    queryKey: ["my-notifications", user?.id],
    queryFn: () => listNotifications(),
    enabled: !!user,
    staleTime: 60_000,
  });
  const notifications = (notificationsQuery.data?.notifications ?? []) as Array<{
    id: string;
    category: string;
    title: string;
    body: string;
    action_url: string | null;
    read_at: string | null;
    created_at: string;
  }>;
  const unreadCount = notifications.filter((n) => !n.read_at).length;

  const markReadMutation = useMutation({
    mutationFn: (id: string) => markRead({ data: { id } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["my-notifications", user?.id] });
    },
  });

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("dot-sidebar-collapsed") === "true");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    setShowNavigation(false);
  }, [pathname]);

  function toggleSidebar() {
    setCollapsed((value) => {
      try {
        localStorage.setItem("dot-sidebar-collapsed", String(!value));
      } catch {
        /* ignore */
      }
      return !value;
    });
  }

  const updateRolesFn = useServerFn(updateUserRoles);

  useEffect(() => {
    if (!loading && user && roles.length === 0) {
      navigate({ to: "/onboarding" });
    }
  }, [loading, user, roles, navigate]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    qc.clear();
    navigate({ to: "/auth", replace: true });
  }

  function openRoleDialog() {
    setTempRoles(roles.filter((r) => SELF_ASSIGNABLE_ROLES.includes(r)));
    setShowRoleDialog(true);
  }

  async function saveRoles() {
    const selfAssigned = tempRoles.filter((r) => SELF_ASSIGNABLE_ROLES.includes(r));
    const hasProtected = roles.some((r) => !SELF_ASSIGNABLE_ROLES.includes(r));
    if (selfAssigned.length === 0 && !hasProtected) {
      toast.error("Select at least one workspace role.");
      return;
    }
    setSavingRoles(true);
    try {
      await updateRolesFn({ data: { roles: selfAssigned } });
      toast.success("Workspace roles updated.");
      await refresh();
      setShowRoleDialog(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update roles");
    } finally {
      setSavingRoles(false);
    }
  }

  if (loading) {
    return (
      <div
        className="flex min-h-dvh flex-col items-center justify-center gap-2.5 bg-canvas"
        role="status"
        aria-label="Loading BUILD workspace"
      >
        <Loader2 className="size-6 animate-spin text-primary" strokeWidth={1.75} />
        <span className="font-mono text-xs font-semibold tracking-wider text-muted-foreground">
          BUILD by DOT
        </span>
      </div>
    );
  }

  const visibleSecondary = SECONDARY_NAV.filter(
    (item) => !item.roles || item.roles.some((r) => roles.includes(r)),
  );
  const initial = (profile?.name || profile?.email || "?").charAt(0).toUpperCase();
  const activePrimary = PRIMARY_NAV.find((item) => isNavActive(pathname, item));
  const activeSecondary = [...visibleSecondary, ...MARKETPLACE_NAV].find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  const pageContextLabel = activeSecondary?.label ?? activePrimary?.label ?? "Workspace";

  function renderSidebarNav(compact = false) {
    return (
      <nav aria-label="Workspace navigation" className="space-y-5">
        <div className="space-y-1">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                title={compact ? item.label : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl text-sm font-medium transition-colors",
                  compact ? "justify-center px-0" : "px-3",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon className="size-5 shrink-0" strokeWidth={1.75} />
                {!compact && <span className="truncate">{item.label}</span>}
                {compact && <span className="sr-only">{item.label}</span>}
              </Link>
            );
          })}
        </div>

        <div className="space-y-1 border-t border-sidebar-border pt-4">
          {!compact && (
            <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">Workspaces</p>
          )}
          {visibleSecondary.map((item) => {
            const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                title={compact ? item.label : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors",
                  compact ? "justify-center px-0" : "px-3",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon className="size-4 shrink-0" strokeWidth={1.75} />
                {!compact && <span className="truncate">{item.label}</span>}
                {compact && <span className="sr-only">{item.label}</span>}
              </Link>
            );
          })}
        </div>

        {!compact && (
          <details className="border-t border-sidebar-border pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
              <span>Marketplace &amp; Services</span>
              <ChevronDown className="size-3.5" strokeWidth={1.75} />
            </summary>
            <div className="mt-1 space-y-1">
              {MARKETPLACE_NAV.map((item) => {
                const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                      active
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <item.icon className="size-4 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </details>
        )}
      </nav>
    );
  }

  return (
    <div className="dot-workspace min-h-dvh bg-canvas text-foreground">
      <a
        href="#workspace-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-card focus:px-4 py-2.5 text-sm font-medium text-foreground focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>

      {/* Clean Minimalist Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/95 backdrop-blur-md">
        <div className="flex h-15 items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="size-10 shrink-0 rounded-full lg:hidden"
              onClick={() => setShowNavigation(true)}
              aria-label="Open workspace menu"
            >
              <Menu className="size-5" strokeWidth={1.75} />
            </Button>
            <Logo to="/dashboard" className="shrink-0" />
            <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />
            <span className="hidden truncate text-sm font-medium text-muted-foreground sm:block">
              {pageContextLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <div className="hidden xl:block">
              <EcosystemSwitcher compact />
            </div>

            {/* Compact Wallet Credits readout on desktop */}
            <Link
              to="/wallet"
              className="hidden h-9 items-center gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted md:inline-flex tabular-nums"
              title="Open BUILD Wallet"
            >
              <Wallet className="size-3.5 text-primary" strokeWidth={1.75} />
              <span>
                {wallet.isError
                  ? "Wallet"
                  : wallet.isPending
                    ? "—"
                    : `${formatDot(wallet.data ?? 0)} DOT`}
              </span>
            </Link>

            {/* Notifications Bell (Image 1 & 2 header pattern) */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowNotificationsDrawer(true)}
              aria-label="Open notifications"
              title="Notifications"
              className="relative size-10 rounded-full text-muted-foreground hover:text-foreground"
            >
              <Bell className="size-5" strokeWidth={1.75} />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 flex size-2 rounded-full bg-primary ring-2 ring-canvas" />
              )}
            </Button>

            {/* Ping Inbox entry point */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowInboxDrawer(true)}
              aria-label="Open Ping Inbox"
              title="Inbox (Ping)"
              className="size-10 rounded-full text-muted-foreground hover:text-foreground"
            >
              <MessageSquare className="size-5" strokeWidth={1.75} />
            </Button>

            {/* GRIOT AI entry point */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowGriotDrawer(true)}
              aria-label="Open GRIOT AI assistant"
              title="GRIOT AI"
              className="size-10 rounded-full text-muted-foreground hover:text-foreground"
            >
              <Sparkles className="size-5" strokeWidth={1.75} />
            </Button>

            <ThemeToggle />

            {/* Role Switcher */}
            {roles.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="hidden h-9 gap-1.5 rounded-full px-3 text-xs font-medium sm:inline-flex"
                  >
                    <span>{activeRole ? ROLE_LABELS[activeRole] : "Role"}</span>
                    <ChevronDown className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    Switch workspace role
                  </div>
                  {roles.map((role) => (
                    <DropdownMenuItem
                      key={role}
                      onClick={() => switchActiveRole(role)}
                      className={cn(
                        "min-h-10 gap-2",
                        activeRole === role && "bg-primary/10 text-primary",
                      )}
                    >
                      <UserCheck className="size-4" strokeWidth={1.75} />
                      <span>{ROLE_LABELS[role]}</span>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={openRoleDialog} className="min-h-10 gap-2">
                    <Settings className="size-4" strokeWidth={1.75} />
                    <span>Manage roles</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Profile Avatar */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowProfileDrawer(true)}
              className="size-10 rounded-full border border-border bg-surface-elevated text-sm font-semibold text-foreground hover:bg-muted"
              aria-label="Open profile"
            >
              {initial}
            </Button>
          </div>
        </div>
      </header>

      <div className="flex w-full items-start">
        {/* Desktop Persistent Compact Sidebar */}
        <aside
          className={cn(
            "sticky top-15 hidden h-[calc(100dvh-3.75rem)] shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:flex",
            collapsed ? "w-[72px]" : "w-60",
          )}
        >
          <div className="flex items-center justify-between px-3 py-3">
            {!collapsed && (
              <span className="px-2 text-xs font-medium text-muted-foreground">
                {activeRole ? ROLE_LABELS[activeRole] : "Workspace"}
              </span>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSidebar}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              className="size-9 shrink-0 rounded-lg text-muted-foreground hover:text-foreground"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" strokeWidth={1.75} />
              ) : (
                <PanelLeftClose className="size-4" strokeWidth={1.75} />
              )}
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            {renderSidebarNav(collapsed)}
          </div>

          <div className="border-t border-sidebar-border p-3">
            <Button
              variant="ghost"
              onClick={handleSignOut}
              title={collapsed ? "Sign out" : undefined}
              className={cn(
                "h-10 w-full gap-3 text-muted-foreground hover:text-foreground",
                collapsed ? "justify-center px-0" : "justify-start px-3",
              )}
            >
              <LogOut className="size-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span>Sign out</span>}
            </Button>
          </div>
        </aside>

        {/* Focused Main Content Area */}
        <main
          id="workspace-content"
          tabIndex={-1}
          className="workspace-content mx-auto min-w-0 max-w-6xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-12"
        >
          {children}
        </main>
      </div>

      {/* Mobile Floating Kinetic-Glass Concentric Pill Bottom Dock (Images 1, 2, 4, 5) */}
      <nav
        aria-label="Primary mobile navigation"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-full border border-glass-border bg-glass-panel p-1.5 shadow-lg backdrop-blur-xl">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-full transition-all duration-200",
                  active
                    ? "bg-hero-ink px-4 text-hero-ink-foreground shadow-sm dark:bg-primary dark:text-primary-foreground font-semibold"
                    : "w-11 text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                )}
              >
                <item.icon className="size-[19px] shrink-0" strokeWidth={1.85} />
                {active && (
                  <span className="text-xs font-semibold tracking-tight">{item.label}</span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Mobile Categorized Workspace Hub Drawer (Part D — eliminates long stacked menus) */}
      <Sheet open={showNavigation} onOpenChange={setShowNavigation}>
        <SheetContent side="left" className="w-[min(92vw,360px)] overflow-y-auto bg-canvas p-4">
          <SheetHeader className="mb-4 text-left">
            <SheetTitle>
              <Logo to="/dashboard" />
            </SheetTitle>
            <SheetDescription>Jump directly to any workspace category.</SheetDescription>
          </SheetHeader>

          <div className="space-y-4">
            {/* Primary Destinations Grid */}
            <div className="rounded-[20px] border border-border bg-card p-3 space-y-2">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Core Destinations
              </p>
              <div className="grid grid-cols-2 gap-2">
                {PRIMARY_NAV.map((item) => {
                  const active = isNavActive(pathname, item);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface-elevated/50 text-foreground hover:border-primary/40",
                      )}
                    >
                      <item.icon className="size-4 shrink-0" strokeWidth={1.85} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Secondary Workspaces Categorized Grid */}
            <div className="rounded-[20px] border border-border bg-card p-3 space-y-2">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Workspaces &amp; Programmes
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[...visibleSecondary, ...MARKETPLACE_NAV].map((item) => {
                  const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors",
                        active
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border/70 bg-surface-elevated/40 text-foreground hover:bg-muted",
                      )}
                    >
                      <item.icon
                        className="size-3.5 shrink-0 text-muted-foreground"
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Compact Role Switcher + Sign Out */}
            <div className="rounded-[20px] border border-border bg-card p-3 space-y-2">
              <div className="flex items-center justify-between px-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Active Role
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowNavigation(false);
                    openRoleDialog();
                  }}
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  Manage
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {roles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => switchActiveRole(role)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      role === activeRole
                        ? "border-primary bg-primary/15 text-primary font-semibold"
                        : "border-border bg-surface-elevated/40 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {ROLE_LABELS[role]}
                  </button>
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-1 h-9 w-full justify-start gap-2 text-xs text-destructive hover:text-destructive"
                onClick={handleSignOut}
              >
                <LogOut className="size-3.5" />
                Sign out
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Ping Inbox Drawer (Phase 1 honest foundation; Phase 4 wires live Ping bridge) */}
      <Sheet open={showInboxDrawer} onOpenChange={setShowInboxDrawer}>
        <SheetContent side="right" className="w-full sm:max-w-md bg-card p-5 overflow-y-auto">
          <SheetHeader className="text-left border-b border-border pb-4">
            <div className="flex items-center justify-between gap-2 pr-6">
              <SheetTitle className="font-display text-lg font-semibold">Inbox</SheetTitle>
              <StatusIndicator label="Powered by PING by DOT" tone="neutral" />
            </div>
            <SheetDescription>
              Direct founder-to-investor messaging and live calls are owned by PING by DOT.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-4">
            <div className="rounded-[16px] border border-border bg-surface-elevated/60 p-4 space-y-2">
              <p className="text-sm font-medium text-foreground">
                PING by DOT messaging connection pending
              </p>
              <p className="text-sm text-muted-foreground">
                BUILD does not store private messages. Your inbox activates once your PING by DOT
                identity is linked and direct messaging credentials are enabled.
              </p>
            </div>
            <div className="rounded-[16px] border border-border bg-card p-4 space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Live voice and video calls
              </p>
              <p className="text-sm text-muted-foreground">
                Available through PING by DOT once live calling is enabled for your account.
              </p>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* GRIOT Assistant Drawer */}
      <Sheet open={showGriotDrawer} onOpenChange={setShowGriotDrawer}>
        <SheetContent side="right" className="w-full sm:max-w-md bg-card p-5 overflow-y-auto">
          <SheetHeader className="text-left border-b border-border pb-4">
            <div className="flex items-center justify-between gap-2 pr-6">
              <SheetTitle className="font-display text-lg font-semibold">GRIOT AI</SheetTitle>
              <StatusIndicator label="Coming Soon" tone="gold" />
            </div>
            <SheetDescription>
              AI guidance grounded in your venture records and AVA assessments.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-4">
            <div className="rounded-[16px] border border-border bg-surface-elevated/60 p-4 space-y-2">
              <p className="text-sm font-medium text-foreground">GRIOT workspace activation</p>
              <p className="text-sm text-muted-foreground">
                GRIOT connects directly to your venture records, milestones, and AVA evaluations.
                Interactive assistant sessions activate when your workspace entitlement is enabled.
              </p>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Manage Roles Dialog — SEC-01 hardened */}
      <Dialog open={showRoleDialog} onOpenChange={setShowRoleDialog}>
        <DialogContent className="max-w-md border border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="font-display text-base font-semibold">
              Manage workspace roles
            </DialogTitle>
          </DialogHeader>
          <div className="my-2 space-y-4 text-left">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Choose the contributor roles active on your account. Switch roles anytime from the
              header.
            </p>
            <div className="space-y-3 rounded-[16px] border border-border bg-surface-elevated/50 p-4">
              {SELF_ASSIGNABLE_ROLES.map((r) => {
                const checked = tempRoles.includes(r);
                return (
                  <div key={r} className="flex items-start gap-3">
                    <Checkbox
                      id={`manage-role-${r}`}
                      checked={checked}
                      onCheckedChange={(isChecked) => {
                        setTempRoles((prev) =>
                          isChecked ? [...prev, r] : prev.filter((x) => x !== r),
                        );
                      }}
                      className="mt-0.5"
                    />
                    <div className="grid gap-0.5">
                      <Label
                        htmlFor={`manage-role-${r}`}
                        className="cursor-pointer text-sm font-medium text-foreground"
                      >
                        {ROLE_LABELS[r]}
                      </Label>
                      <span className="text-xs text-muted-foreground">
                        {r === "founder" &&
                          "Create and manage ventures, metrics, and AVA readiness."}
                        {r === "builder" && "Collaborate on ventures and product execution."}
                        {r === "vendor" && "Provide specialist services across the ecosystem."}
                        {r === "community_leader" &&
                          "Lead founder hubs and report cohort progress."}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-start gap-2.5 rounded-[12px] border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.75} />
              <span>
                {APPROVAL_REQUIRED_ROLES.map((r) => ROLE_LABELS[r]).join(" and ")} access requires
                verified onboarding and approval rather than self-assignment.
              </span>
            </div>

            {roles.some((r) => r === "admin" || r === "super_admin") && (
              <div className="flex items-center gap-2 rounded-[12px] border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive">
                <ShieldAlert className="size-4 shrink-0" strokeWidth={1.75} />
                <span>
                  Admin roles are managed exclusively through audited Super Admin controls.
                </span>
              </div>
            )}
          </div>
          <DialogFooter className="border-t border-border pt-3">
            <Button variant="outline" size="sm" onClick={() => setShowRoleDialog(false)}>
              Cancel
            </Button>
            <Button variant="default" size="sm" disabled={savingRoles} onClick={saveRoles}>
              {savingRoles && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Save roles
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mandatory Temporary Password Update */}
      <Dialog open={profile?.force_password_change === true}>
        <DialogContent
          className="max-w-md border border-border bg-card text-foreground"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="font-display text-base font-semibold">
              Update temporary password
            </DialogTitle>
          </DialogHeader>
          <div className="my-2 space-y-4 text-left">
            <p className="text-sm text-muted-foreground">
              Set a new password before continuing into your workspace.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="mandatory-password">New password</Label>
              <Input
                id="mandatory-password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
          </div>
          <DialogFooter className="border-t border-border pt-3">
            <Button
              variant="default"
              disabled={updatingPassword || newPassword.length < 8}
              onClick={async () => {
                setUpdatingPassword(true);
                try {
                  const { error: authErr } = await supabase.auth.updateUser({
                    password: newPassword,
                  });
                  if (authErr) throw authErr;
                  const { error: rpcErr } = await supabase.rpc("complete_forced_password_change");
                  if (rpcErr) throw rpcErr;
                  toast.success("Password updated.");
                  setNewPassword("");
                  await refresh();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Failed to update password");
                } finally {
                  setUpdatingPassword(false);
                }
              }}
              className="w-full"
            >
              {updatingPassword && <Loader2 className="mr-2 size-4 animate-spin" />}
              Update password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Notifications Drawer (Real notifications table with graceful empty state) */}
      <Sheet open={showNotificationsDrawer} onOpenChange={setShowNotificationsDrawer}>
        <SheetContent side="right" className="w-full sm:max-w-md bg-card p-5 overflow-y-auto">
          <SheetHeader className="text-left border-b border-border pb-4">
            <div className="flex items-center justify-between gap-2 pr-6">
              <SheetTitle className="font-display text-lg font-semibold">Notifications</SheetTitle>
              <StatusIndicator
                label={unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
                tone={unreadCount > 0 ? "emerald" : "neutral"}
              />
            </div>
            <SheetDescription>
              Venture review updates, FINDR enquiries, credit transfers, and account alerts.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5 space-y-3">
            {isNativeCapacitorRuntime() && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs">
                <div>
                  <p className="font-semibold text-foreground">Device Push Alerts</p>
                  <p className="text-muted-foreground">
                    Enable Android notifications for BUILD &amp; DOT BUILD 2027 updates.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="default"
                  onClick={async () => {
                    const res = await requestNativePushPermissions();
                    if (res.granted) {
                      toast.success("Device notification permissions enabled.");
                    } else {
                      toast.info("Enable notifications in Android Settings to receive alerts.");
                    }
                  }}
                >
                  Enable
                </Button>
              </div>
            )}
            {notifications.length === 0 ? (
              <div className="rounded-[20px] border border-border bg-surface-elevated/50 p-6 text-center space-y-2">
                <Bell className="mx-auto size-6 text-muted-foreground" strokeWidth={1.6} />
                <p className="text-sm font-medium text-foreground">No notifications yet</p>
                <p className="text-xs text-muted-foreground">
                  Activity across your ventures, FINDR enquiries, and wallet will appear here in
                  real time.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (!n.read_at) markReadMutation.mutate(n.id);
                      if (
                        typeof n.action_url === "string" &&
                        n.action_url.startsWith("/") &&
                        !n.action_url.startsWith("//")
                      ) {
                        setShowNotificationsDrawer(false);
                        void navigate({ to: n.action_url as never });
                      }
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40",
                      !n.read_at && "bg-primary/[0.04]",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        n.read_at ? "bg-muted-foreground/30" : "bg-primary",
                      )}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-foreground">{n.title}</p>
                      <p className="text-xs text-muted-foreground">{n.body}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Profile & Account Settings Drawer (Image 3 Metallic Member Card + Image 5 Grouped Settings) */}
      <Sheet open={showProfileDrawer} onOpenChange={setShowProfileDrawer}>
        <SheetContent
          side="right"
          className="max-h-dvh w-full overflow-y-auto border-l border-border bg-canvas p-5 text-foreground sm:max-w-md"
        >
          <SheetHeader className="pb-2 text-left">
            <div className="flex items-center gap-3.5">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.name || "Member"}
                  className="size-13 shrink-0 rounded-full border border-border object-cover"
                />
              ) : (
                <span className="flex size-13 shrink-0 items-center justify-center rounded-full border border-border bg-hero-ink font-display text-lg font-semibold text-hero-ink-foreground">
                  {initial}
                </span>
              )}
              <div className="min-w-0">
                <SheetTitle className="truncate font-display text-lg font-semibold">
                  {profile?.name || "Member"}
                </SheetTitle>
                <SheetDescription className="truncate text-xs">
                  {profile?.email || "Signed-in account"}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div className="mt-4 space-y-5 text-left">
            {/* Metallic Obsidian Member Card (Image 3 Profile Reference) */}
            <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-hero-ink p-4 text-hero-ink-foreground shadow-md">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-gold/20 blur-2xl"
              />
              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-hero-ink-muted">
                      Non-cash DOT Credits
                    </p>
                    <p className="mt-0.5 font-display text-2xl font-bold tabular-nums">
                      {wallet.isPending ? "—" : `${formatDot(wallet.data ?? 0)} DOT`}
                    </p>
                  </div>
                  <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-gold">
                    {activeRole ? ROLE_LABELS[activeRole] : "Member"}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-hero-ink-muted">
                      DOT ID
                    </p>
                    <p className="font-mono text-xs font-medium text-hero-ink-foreground">
                      {profile?.dot_id || "—"}
                    </p>
                  </div>
                  {profile?.dot_id && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-full border-white/15 bg-white/10 text-xs text-hero-ink-foreground hover:bg-white/20"
                      onClick={() => {
                        navigator.clipboard.writeText(profile.dot_id!);
                        setCopiedDotId(true);
                        toast.success("DOT ID copied");
                        setTimeout(() => setCopiedDotId(false), 1500);
                      }}
                    >
                      {copiedDotId ? (
                        <Check className="size-3.5 text-primary" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                      Copy
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Grouped Settings Cards (Image 5 Seva Kogaev Reference) */}
            <SettingsGroupCard title="General">
              <SettingsRow
                icon={Edit3}
                label="Edit profile"
                subtitle={profile?.location || "Update bio, links, and industry"}
                onClick={() => {
                  setShowProfileDrawer(false);
                  setShowEditProfile(true);
                }}
              />
              <SettingsRow
                icon={Bell}
                label="Notifications"
                subtitle={unreadCount > 0 ? `${unreadCount} unread alerts` : "Up to date"}
                onClick={() => {
                  setShowProfileDrawer(false);
                  setShowNotificationsDrawer(true);
                }}
              />
              <SettingsRow
                icon={Palette}
                label="Appearance"
                subtitle="Dark ink / Alabaster parity"
                rightSlot={<ThemeToggle />}
              />
            </SettingsGroupCard>

            <SettingsGroupCard title="Workspace & Security">
              <SettingsRow
                icon={UserRound}
                label="Manage workspace roles"
                subtitle={roles.map((r) => ROLE_LABELS[r]).join(", ") || "Configure roles"}
                onClick={() => {
                  setShowProfileDrawer(false);
                  openRoleDialog();
                }}
              />
              <SettingsRow
                icon={KeyRound}
                label="Password & security"
                subtitle="Reset password via verified email"
                to="/reset-password"
              />
              <SettingsRow
                icon={GraduationCap}
                label="Builders Challenge & DOT BUILD"
                subtitle="Structured build progression and cohort workspace"
                to="/challenge"
              />
            </SettingsGroupCard>

            <SettingsGroupCard title="Payments & Transfers">
              <SettingsRow
                icon={CreditCard}
                label="BUILD Wallet & AURION"
                subtitle="DOT credits, transfers, and multi-asset rails"
                to="/wallet"
              />
              <SettingsRow
                icon={LogOut}
                label="Sign out"
                subtitle="Clears local session and workspace cache"
                onClick={handleSignOut}
                destructive
              />
            </SettingsGroupCard>

            <PingAccountPanel />

            <AvaHistorySection userId={user?.id} />
            <WalletActivitySection userId={user?.id} />
          </div>
        </SheetContent>
      </Sheet>

      <ProfileEditDialog open={showEditProfile} onOpenChange={setShowEditProfile} />
    </div>
  );
}

function AvaHistorySection({ userId }: { userId?: string }) {
  const { data: history = [] } = useQuery({
    queryKey: ["drawer-vantage-history", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase
        .from("assessments")
        .select("id, vantage_point, created_at, founder_archetype")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(4);
      return data || [];
    },
  });

  if (history.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Recent AVA Assessments</p>
      <div className="divide-y divide-border rounded-[16px] border border-border bg-card px-4">
        {history.map((h) => (
          <div key={h.id} className="flex items-center justify-between py-3 text-xs">
            <div>
              <p className="font-medium text-foreground">
                {h.founder_archetype || "AVA Readiness"}
              </p>
              <p className="text-muted-foreground tabular-nums">
                {new Date(h.created_at).toLocaleDateString()}
              </p>
            </div>
            <span className="font-semibold text-primary tabular-nums">
              {h.vantage_point} / 1000
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WalletActivitySection({ userId }: { userId?: string }) {
  const { data: activity = [] } = useQuery({
    queryKey: ["drawer-wallet-activity", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase
        .from("transactions")
        .select("id, amount, type, description, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  if (activity.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Recent DOT credit activity</p>
      <div className="divide-y divide-border rounded-[16px] border border-border bg-card px-4">
        {activity.map((a) => {
          const isCredit = a.amount > 0;
          return (
            <div key={a.id} className="flex items-start justify-between gap-3 py-3 text-xs">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">{a.description || a.type}</p>
                <p className="text-muted-foreground tabular-nums">
                  {new Date(a.created_at).toLocaleDateString()}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 font-semibold tabular-nums",
                  isCredit ? "text-primary" : "text-foreground",
                )}
              >
                {isCredit ? "+" : ""}
                {formatDot(a.amount)} DOT
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
