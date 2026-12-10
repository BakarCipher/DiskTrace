import React, { useState, useEffect, createContext, useContext } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useNavigate,
  useParams,
  Navigate,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";
import {
  LayoutDashboard,
  FolderKanban,
  HardDrive,
  FolderSearch,
  RotateCcw,
  Scissors,
  Binary,
  ScanSearch,
  Fingerprint,
  Clock,
  ShieldCheck,
  Link2,
  FileText,
  Settings,
  Users,
  UserCog,
  ScrollText,
  Activity,
  ChevronRight,
  ChevronLeft,
  Search,
  Plus,
  ArrowUpRight,
  ArrowRight,
  Download,
  Upload,
  LogOut,
  Menu,
  X,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  LoaderCircle,
  Lock,
  CheckCircle2,
  Database,
  File,
  Folder,
  MoreHorizontal,
  RefreshCw,
  Archive,
  Bookmark,
  Play,
  Square,
  Shield,
  Layers,
  ChevronDown,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  api,
  setCsrf,
  upload,
  download,
  bytes,
  date,
  type Row,
  type Case,
  type User,
} from "./api";
import { Button } from "./components/ui/button";
import "./styles.css";

const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});
const Auth = createContext<{ user: User | null; refresh: () => Promise<void> }>(
  { user: null, refresh: async () => {} },
);
const Workspace = createContext<{
  caseId: string;
  setCaseId: (s: string) => void;
  cases: Case[];
}>({ caseId: "", setCaseId: () => {}, cases: [] });
const Toast = createContext<(s: string, bad?: boolean) => void>(() => {});
function App() {
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);
  async function refresh() {
    try {
      const r = await api("/auth/me");
      setCsrf(r.csrf);
      setUser(r.user);
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  if (!ready)
    return (
      <div className="boot">
        <Fingerprint size={42} />
        <p>Opening your investigation workspace…</p>
      </div>
    );
  return (
    <Auth.Provider value={{ user, refresh }}>
      <Toast.Provider value={(text, bad) => setToast({ text, bad })}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/auth/:mode" element={<AuthPage />} />
          <Route
            path="/app/*"
            element={user ? <Shell /> : <Navigate to="/auth/login" />}
          />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
        {toast && (
          <div role="status" className={"toast " + (toast.bad ? "error" : "")}>
            {toast.bad ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{toast.text}</span>
            <button
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
            >
              <X size={16} />
            </button>
          </div>
        )}
      </Toast.Provider>
    </Auth.Provider>
  );
}
function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={"brand " + (light ? "light" : "")}>
      <span className="brand-icon">
        <Fingerprint size={26} />
      </span>
      <span>
        BAKARCIPHER
        <strong>
          DISKTRACE<span className="brand-dot">.</span>
        </strong>
      </span>
    </Link>
  );
}
function Scanner() {
  return (
    <div className="scanner">
      <div className="orbit o1" />
      <div className="orbit o2" />
      <div className="orbit o3" />
      <div className="scan-ray" />
      <div className="scan-core">
        <HardDrive size={56} />
        <span>READ ONLY</span>
      </div>
      <div className="scan-label sl1">
        <ShieldCheck size={17} /> Integrity first
      </div>
      <div className="scan-label sl2">
        <File size={17} /> Every byte tells a story
      </div>
      <span className="scan-dot d1" />
      <span className="scan-dot d2" />
    </div>
  );
}
function Landing() {
  const [active, setActive] = useState(0);
  const steps = ["Acquire", "Analyze", "Recover", "Report"];
  return (
    <div className="landing">
      <nav className="landing-nav">
        <Brand />
        <div>
          <a href="#workflow">The workflow</a>
          <a href="#capabilities">Capabilities</a>
          <Link to="/auth/login">
            Sign in <ArrowUpRight size={15} />
          </Link>
          <Link className="btn btn-primary" to="/auth/register">
            Get started <ArrowRight size={16} />
          </Link>
        </div>
      </nav>
      <main>
        <section className="hero">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <span className="eyebrow">
              <span className="live-dot" /> DIGITAL FORENSICS, WITH CLARITY
            </span>
            <h1>
              Every disk holds
              <br />a story.
              <br />
              <em>Uncover yours.</em>
            </h1>
            <p className="tagline">Uncover. Recover. Reconstruct.</p>
            <p className="hero-copy">
              Advanced digital forensic investigation, from the first byte to
              the final report. One considered workspace for evidence that
              matters.
            </p>
            <div className="hero-actions">
              <Link to="/auth/register" className="btn btn-primary">
                Start an investigation <ArrowUpRight size={18} />
              </Link>
              <a className="btn btn-outline" href="#workflow">
                Explore the platform <ArrowRight size={17} />
              </a>
            </div>
            <div className="hero-trust">
              <span>
                <Lock size={14} /> Read-only acquisition
              </span>
              <span>
                <ShieldCheck size={14} /> SHA-256 integrity
              </span>
              <span>
                <Link2 size={14} /> Recorded custody
              </span>
            </div>
          </motion.div>
          <motion.div
            className="hero-art"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9 }}
          >
            <div className="art-kicker">
              THE INVESTIGATION LAYER <span>01 / 04</span>
            </div>
            <Scanner />
            <div className="art-footer">
              <span className="live-dot" /> Evidence preserved. Possibilities
              revealed.
              <small>Illustrative visualization · no evidence loaded</small>
            </div>
          </motion.div>
        </section>
        <section id="workflow" className="workflow">
          <div>
            <span className="eyebrow">A CONNECTED INVESTIGATION</span>
            <h2>
              From hidden bytes
              <br />
              to a clearer picture.
            </h2>
            <p>
              A deliberate workflow. A defensible record.
              <br />
              Your evidence stays under your control.
            </p>
          </div>
          <div className="workflow-steps">
            {steps.map((s, i) => (
              <button
                key={s}
                className={active === i ? "active" : ""}
                onClick={() => setActive(i)}
              >
                <span>0{i + 1}</span>
                <div>
                  <h3>{s}</h3>
                  <p>
                    {
                      [
                        "Upload authorized disk images. Preserve the original and calculate its fingerprint.",
                        "Map partitions and explore real filesystem entries, timestamps, and metadata.",
                        "Extract available deleted content and inspect bounded signature candidates.",
                        "Bring findings, hashes, and custody history into a professional report.",
                      ][i]
                    }
                  </p>
                </div>
                <ArrowUpRight size={20} />
              </button>
            ))}
          </div>
        </section>
        <section id="capabilities" className="capabilities">
          <span className="eyebrow">PRECISION AT EVERY LAYER</span>
          <h2>Built for the work behind the findings.</h2>
          <div className="cap-grid">
            {[
              [
                HardDrive,
                "Disk intelligence",
                "Read-only partition and filesystem analysis with The Sleuth Kit.",
              ],
              [
                RotateCcw,
                "Meaningful recovery",
                "Deleted entry extraction with transparent recovery limitations.",
              ],
              [
                Binary,
                "Look beneath the surface",
                "Bounded hex inspection, signatures, and actual file metadata.",
              ],
              [
                ShieldCheck,
                "Trust, documented",
                "Incremental hashes, evidence records, and append-only custody history.",
              ],
            ].map(([Icon, title, copy]: any) => (
              <motion.article
                whileInView={{ opacity: 1, y: 0 }}
                initial={{ opacity: 0, y: 12 }}
                viewport={{ once: true }}
                key={title}
              >
                <Icon size={25} />
                <h3>{title}</h3>
                <p>{copy}</p>
              </motion.article>
            ))}
          </div>
        </section>
        <section className="landing-preview">
          <div>
            <span className="eyebrow">YOUR INVESTIGATION, IN FOCUS</span>
            <h2>
              A workspace that
              <br />
              keeps the signal clear.
            </h2>
            <p>
              Cases, evidence, recovery, and reporting.
              <br />
              Connected through a single investigation.
            </p>
            <Link className="btn btn-primary" to="/auth/login">
              Open your workspace <ArrowRight size={17} />
            </Link>
          </div>
          <div className="preview-card">
            <div className="preview-top">
              <Fingerprint /> Investigation overview{" "}
              <span className="badge">Illustrative demo</span>
            </div>
            <div className="preview-stats">
              <div>
                <small>Case workspace</small>
                <strong>Organized.</strong>
              </div>
              <div>
                <small>Evidence workflow</small>
                <strong>Traceable.</strong>
              </div>
            </div>
            <div className="preview-bars">
              {[40, 58, 45, 75, 60, 86, 72, 95].map((h, i) => (
                <div key={i} style={{ height: h + "%" }} />
              ))}
            </div>
            <p>
              Illustrative layout. Operational dashboards use only your stored
              records.
            </p>
          </div>
        </section>
        <section className="landing-cta">
          <ShieldCheck size={34} />
          <h2>
            Protect the evidence.
            <br />
            Let the facts speak.
          </h2>
          <Link className="btn btn-primary" to="/auth/register">
            Create your workspace <ArrowUpRight size={17} />
          </Link>
        </section>
      </main>
      <footer>
        <Brand />
        <p>Uncover. Recover. Reconstruct.</p>
        <span>For authorized forensic investigations.</span>
        <div className="developer-credit">
          <span>
            Created by{" "}
            <a href="https://www.linkedin.com/in/bakarcipher/">BakarCipher</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
function AuthPage() {
  const { mode = "login" } = useParams(),
    { user, refresh } = useContext(Auth),
    notify = useContext(Toast),
    navigate = useNavigate();
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const register = mode === "register",
    forgot = mode === "forgot",
    reset = mode === "reset";
  if (user) return <Navigate to="/app" />;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const d = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (forgot) {
        const r = await api("/auth/forgot", { email: d.email });
        notify(r.message);
      } else if (reset) {
        await api("/auth/reset", { token: d.token, password: d.password });
        notify("Password reset. Sign in to continue.");
        navigate("/auth/login");
      } else if (register) {
        await api("/auth/register", d);
        notify("Account created. Sign in to continue.");
        navigate("/auth/login");
      } else {
        const r = await api("/auth/login", d);
        setCsrf(r.csrf);
        await refresh();
        navigate("/app");
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <aside>
        <Brand light />
        <div>
          <span className="eyebrow">A CLEARER PATH TO THE TRUTH</span>
          <h1>
            Small traces.
            <br />
            Significant
            <br />
            <em>discoveries.</em>
          </h1>
          <Scanner />
          <p>Uncover. Recover. Reconstruct.</p>
        </div>
        <small>
          <Lock size={14} /> Your evidence. Your investigation. Your control.
        </small>
      </aside>
      <main>
        <Link to="/" className="back-link">
          <ChevronLeft size={16} /> Back to platform
        </Link>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="auth-form"
        >
          <span className="eyebrow">BAKARCIPHER DISKTRACE</span>
          <h2>
            {register
              ? "Start with clarity."
              : forgot
                ? "Recover your access."
                : reset
                  ? "A fresh start."
                  : "Welcome back."}
          </h2>
          <p>
            {register
              ? "Create your investigator account."
              : forgot
                ? "Request a password reset for your account."
                : reset
                  ? "Enter your reset token and a new password."
                  : "Your next discovery is waiting. Sign in to your workspace."}
          </p>
          <form onSubmit={submit}>
            {register && (
              <Field label="Full name">
                <input
                  name="name"
                  autoComplete="name"
                  required
                  placeholder="Your full name"
                  maxLength={120}
                />
              </Field>
            )}
            {!reset && (
              <Field label="Email address">
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@organization.com"
                />
              </Field>
            )}
            {reset && (
              <Field label="Reset token">
                <input name="token" required />
              </Field>
            )}
            {!forgot && (
              <Field label="Password">
                <div className="password-input">
                  <input
                    name="password"
                    type={show ? "text" : "password"}
                    minLength={10}
                    maxLength={128}
                    autoComplete={
                      register || reset ? "new-password" : "current-password"
                    }
                    required
                    placeholder="At least 10 characters"
                  />
                  <button
                    type="button"
                    aria-label={show ? "Hide password" : "Show password"}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </Field>
            )}
            {!register && !forgot && !reset && (
              <Link className="forgot-link" to="/auth/forgot">
                Forgot password?
              </Link>
            )}
            {error && (
              <div className="error-box">
                <AlertCircle size={17} />
                {error}
              </div>
            )}
            {forgot && (
              <Link className="forgot-link" to="/auth/reset">
                Use a reset ticket
              </Link>
            )}
            <Button disabled={busy} className="full">
              {busy ? <LoaderCircle className="spin" size={18} /> : null}
              {register
                ? "Create account"
                : forgot
                  ? "Request reset"
                  : reset
                    ? "Reset password"
                    : "Sign in to workspace"}
              <ArrowRight size={17} />
            </Button>
          </form>
          <p className="auth-switch">
            {register ? "Already have an account?" : "New to DiskTrace?"}{" "}
            <Link to={register ? "/auth/login" : "/auth/register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
          <div className="auth-security">
            <ShieldCheck size={16} /> Secure sessions · Argon2id password
            protection
          </div>
        </motion.div>
        <small className="auth-bottom">
          For authorized evidence examination only.
        </small>
      </main>
    </div>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Modal({
  title,
  open,
  onClose,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className="modal-content" aria-describedby={undefined}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close className="modal-close" aria-label="Close">
            <X size={20} />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
const nav = [
  ["Overview", "", LayoutDashboard],
  ["Investigation Cases", "cases", FolderKanban],
  ["Disk Images", "images", HardDrive],
  ["File Explorer", "explorer", FolderSearch],
  ["Deleted File Recovery", "recovery", RotateCcw],
  ["File Carving", "carving", Scissors],
  ["Hex Viewer", "hex", Binary],
  ["Metadata Analyzer", "metadata", ScanSearch],
  ["Hash Calculator", "hashes", Fingerprint],
  ["Forensic Timeline", "timeline", Clock],
  ["Evidence Management", "evidence", ShieldCheck],
  ["Chain of Custody", "custody", Link2],
  ["Reports", "reports", FileText],
  ["Settings", "settings", Settings],
] as const;
const adminNav = [
  ["User Management", "users", Users],
  ["Staff Management", "staff", UserCog],
  ["Audit Logs", "audit", ScrollText],
  ["System Health", "health", Activity],
] as const;
function Shell() {
  const { user, refresh } = useContext(Auth),
    notify = useContext(Toast);
  const [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false),
    [caseId, setCaseId] = useState(
      localStorage.getItem("disktrace_case") || "",
    );
  const { data: cases = [] } = useQuery<Case[]>({
    queryKey: ["cases"],
    queryFn: () => api("/cases?limit=100"),
  });
  useEffect(() => {
    if (!cases.find((c) => c.id === caseId)) setCaseId(cases[0]?.id || "");
  }, [cases, caseId]);
  useEffect(() => {
    localStorage.setItem("disktrace_case", caseId);
  }, [caseId]);
  async function logout() {
    try {
      await api("/auth/logout", {});
      client.clear();
      await refresh();
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  return (
    <Workspace.Provider value={{ caseId, setCaseId, cases }}>
      <div className={"app-shell " + (collapsed ? "collapsed" : "")}>
        <aside className={"sidebar " + (mobile ? "mobile-open" : "")}>
          <Brand light />
          <button
            className="sidebar-toggle"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
          <div className="workspace-label">
            <span className="workspace-mark">
              <Layers size={17} />
            </span>
            <div>
              Investigation workspace<small>Evidence, in perspective</small>
            </div>
          </div>
          <nav>
            <p className="nav-caption">WORKSPACE</p>
            {nav.map(([title, path, Icon]) => (
              <NavLink
                end
                to={"/app/" + path}
                key={path}
                title={title}
                onClick={() => setMobile(false)}
                className={({ isActive }) => (isActive ? "active" : "")}
              >
                <Icon size={18} />
                <span>{title}</span>
                {path === "" && <span className="nav-indicator" />}
              </NavLink>
            ))}
            {["SUPER_ADMIN", "FORENSIC_MANAGER"].includes(user!.role) && (
              <>
                <p className="nav-caption admin-caption">ADMINISTRATION</p>
                {adminNav.map(([title, path, Icon]) => (
                  <NavLink
                    to={"/app/" + path}
                    key={path}
                    title={title}
                    onClick={() => setMobile(false)}
                  >
                    <Icon size={18} />
                    <span>{title}</span>
                  </NavLink>
                ))}
              </>
            )}
          </nav>
          <div className="sidebar-bottom">
            <span className="avatar">
              {user!.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <strong>{user!.name}</strong>
              <small>{user!.role.replaceAll("_", " ")}</small>
            </div>
            <button onClick={logout} aria-label="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </aside>
        {mobile && (
          <div className="mobile-shade" onClick={() => setMobile(false)} />
        )}
        <div className="app-body">
          <header className="topbar">
            <div>
              <button
                className="mobile-menu"
                aria-label="Open menu"
                onClick={() => setMobile(true)}
              >
                <Menu size={20} />
              </button>
              <span className="breadcrumb">
                Workspace <ChevronRight size={13} />{" "}
                <strong>Investigation console</strong>
              </span>
            </div>
            <div className="topbar-right">
              <span className="secure-label">
                <span className="live-dot" /> Secure workspace
              </span>
              <div className="topbar-divider" />
              <span className="avatar small">
                {user!.name.slice(0, 2).toUpperCase()}
              </span>
            </div>
          </header>
          <main className="workspace-main">
            <div className="case-selector">
              <span>
                <Layers size={14} /> CASE CONTEXT
              </span>
              <select
                aria-label="Active case"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
              >
                <option value="">Select an investigation</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <span className="timezone">All investigation times in UTC</span>
            </div>
            <Routes>
              <Route index element={<Overview />} />
              <Route path="cases" element={<Cases />} />
              <Route path="images" element={<Artifacts kind="image" />} />
              <Route path="explorer" element={<Explorer />} />
              <Route path="recovery" element={<Explorer deleted />} />
              <Route path="carving" element={<Carving />} />
              <Route path="hex" element={<HexViewer />} />
              <Route path="metadata" element={<Artifacts kind="metadata" />} />
              <Route path="hashes" element={<Artifacts kind="hash" />} />
              <Route path="evidence" element={<Artifacts kind="evidence" />} />
              <Route path="reports" element={<Reports />} />
              <Route path="timeline" element={<Timeline />} />
              <Route path="custody" element={<Custody />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="staff" element={<UsersPage staff />} />
              <Route path="audit" element={<Audit />} />
              <Route path="health" element={<Health />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/app" />} />
            </Routes>
            <div className="workspace-footer">
              <span>
                <Fingerprint size={14} /> BakarCipher DiskTrace
              </span>
              <span>Uncover. Recover. Reconstruct.</span>
              <span>Read-only evidence · Real findings</span>
              <div className="developer-credit">
                <span>
                  Created by{" "}
                  <a href="https://www.linkedin.com/in/bakarcipher/">BakarCipher</a>
                </span>
              </div>
            </div>
          </main>
        </div>
      </div>
    </Workspace.Provider>
  );
}
function Heading({
  eyebrow = "INVESTIGATION WORKSPACE",
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>
          {title}
          <span className="title-dot">.</span>
        </h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
function Empty({
  title = "No records yet",
  text = "Records will appear here as your investigation progresses.",
  action,
}: {
  title?: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <FolderSearch size={28} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
function Loading() {
  return (
    <div className="loading-grid">
      {[1, 2, 3].map((n) => (
        <div key={n} className="skeleton" />
      ))}
    </div>
  );
}
function ErrorState({ error }: { error: Error | null }) {
  return error ? (
    <div className="error-box">
      <AlertCircle size={18} />
      {error.message}
    </div>
  ) : null;
}
function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span
      className={
        "badge " +
        (/Failed|Mismatch|Critical|Deleted/.test(String(children))
          ? "critical"
          : /Completed|Verified|Analyzed|Extracted/.test(String(children))
            ? "success"
            : /Running|Progress|High|Queued/.test(String(children))
              ? "warning"
              : "")
      }
    >
      {children}
    </span>
  );
}
function Panel({
  title,
  sub,
  children,
  action,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Overview() {
  const {
    data: d,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api("/dashboard"),
    refetchInterval: 10000,
  });
  if (isLoading) return <Loading />;
  if (error) return <ErrorState error={error} />;
  const icons = [
    FolderKanban,
    Activity,
    HardDrive,
    File,
    RotateCcw,
    Download,
    ShieldCheck,
    Fingerprint,
  ];
  let trend: Record<string, number> = {};
  d.cases.forEach((c: Case) => {
    const k = c.created.slice(0, 10);
    trend[k] = (trend[k] || 0) + 1;
  });
  const chart = Object.entries(trend)
    .sort()
    .map(([name, value]) => ({ name: name.slice(5), value }));
  return (
    <>
      <Heading
        eyebrow="THE BIG PICTURE"
        title="Investigation overview"
        description="A clear view of your cases, evidence, and every discovery in between."
      >
        <Link className="btn btn-outline" to="/app/reports">
          <Download size={16} /> Create report
        </Link>
        <Link className="btn btn-primary" to="/app/cases">
          <Plus size={16} /> New investigation
        </Link>
      </Heading>
      <div className="overview-banner">
        <div className="banner-icon">
          <ShieldCheck size={24} />
        </div>
        <div>
          <strong>
            Good investigations start with evidence you can trust.
          </strong>
          <p>
            Keep originals intact, verify integrity, and document every step.
          </p>
        </div>
        <Link to="/app/evidence">
          View evidence <ArrowUpRight size={17} />
        </Link>
      </div>
      <div className="metrics">
        {Object.entries(d.metrics).map(([name, value], i) => {
          const Icon = icons[i];
          return (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.035 }}
              key={name}
            >
              <div className="metric-top">
                <span>{name}</span>
                <Icon size={18} />
              </div>
              <strong>{String(value).padStart(2, "0")}</strong>
              <small>
                <span className="metric-dash" /> From investigation records
              </small>
            </motion.article>
          );
        })}
      </div>
      <div className="chart-row">
        <Panel
          title="Investigation activity"
          sub="Cases opened over time"
          action={<Badge>All recorded cases</Badge>}
        >
          {chart.length ? (
            <div className="chart">
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart data={chart}>
                  <defs>
                    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#059669"
                        stopOpacity={0.25}
                      />
                      <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 5"
                    vertical={false}
                    stroke="#e5eeea"
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    fontSize={11}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                    fontSize={11}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="Cases opened"
                    stroke="#059669"
                    strokeWidth={2.5}
                    fill="url(#area)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              title="Your investigation starts here"
              text="Create a case to begin building your activity history."
            />
          )}
        </Panel>
        <Panel title="File composition" sub="Discovered filesystem entries">
          {d.types.length ? (
            <div className="distribution">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={d.types}
                    innerRadius={58}
                    outerRadius={78}
                    dataKey="value"
                    paddingAngle={4}
                  >
                    {d.types.map((_: any, i: number) => (
                      <Cell
                        key={i}
                        fill={
                          [
                            "#059669",
                            "#102820",
                            "#6EE7B7",
                            "#D4A853",
                            "#a9bfb4",
                          ][i % 5]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="legend">
                {d.types.slice(0, 6).map((t: any, i: number) => (
                  <span key={t.name}>
                    <i
                      style={{
                        background: [
                          "#059669",
                          "#102820",
                          "#6EE7B7",
                          "#D4A853",
                          "#a9bfb4",
                        ][i % 5],
                      }}
                    />
                    {t.name}
                    <strong>{t.value}</strong>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <Empty
              title="Awaiting discovery"
              text="Analyze a disk image to see its file composition."
            />
          )}
        </Panel>
      </div>
      <div className="lower-row">
        <Panel
          title="Recent evidence"
          sub="The latest additions to your evidence repository"
          action={
            <Link className="text-link" to="/app/evidence">
              View all <ArrowUpRight size={14} />
            </Link>
          }
        >
          {d.evidence.length ? (
            <div className="simple-list">
              {d.evidence.map((r: Row) => (
                <div key={r.id}>
                  <span className="file-icon">
                    <File size={18} />
                  </span>
                  <div>
                    <strong>{r.name}</strong>
                    <small>
                      {bytes(r.size)} · {r.sha256?.slice(0, 16)}…
                    </small>
                  </div>
                  <Badge>{r.status}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="No evidence collected"
              text="Upload evidence or collect an extracted artifact."
            />
          )}
        </Panel>
        <Panel title="Activity trail" sub="Every action leaves a trace">
          {d.activity.length ? (
            <div className="activity-list">
              {d.activity.map((a: any) => (
                <div key={a.id}>
                  <span className="activity-dot" />
                  <div>
                    <strong>{a.action}</strong>
                    <small>{date(a.created)}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="A clean slate"
              text="Your investigation activity will be recorded here."
            />
          )}
        </Panel>
      </div>
      <div className="quick-start">
        <div>
          <span className="eyebrow">YOUR NEXT STEP</span>
          <h3>Bring your first piece of the puzzle.</h3>
          <p>
            Create a case, add an authorized disk image, and follow the
            evidence.
          </p>
        </div>
        <Link className="btn btn-outline" to="/app/images">
          Upload a disk image <ArrowRight size={17} />
        </Link>
      </div>
    </>
  );
}
function Cases() {
  const { setCaseId } = useContext(Workspace),
    notify = useContext(Toast),
    qc = useQueryClient(),
    { user } = useContext(Auth);
  const [q, setQ] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(0),
    [edit, setEdit] = useState<Case | null | undefined>(undefined),
    [busy, setBusy] = useState(false);
  const {
    data = [],
    error,
    isLoading,
  } = useQuery<Case[]>({
    queryKey: ["cases", q, status, page],
    queryFn: () =>
      api(
        `/cases?q=${encodeURIComponent(q)}&status=${status}&offset=${page * 25}&limit=25`,
      ),
  });
  const { data: staff = [] } = useQuery<User[]>({
    queryKey: ["users"],
    queryFn: () => api("/users"),
    enabled: ["SUPER_ADMIN", "FORENSIC_MANAGER"].includes(user!.role),
  });
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const d = Object.fromEntries(new FormData(e.currentTarget));
      await api(
        "/cases" + (edit ? "/" + edit.id : ""),
        d,
        edit ? "PATCH" : "POST",
      );
      setEdit(undefined);
      await qc.invalidateQueries({ queryKey: ["cases"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      notify("Case saved");
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function archive(c: Case) {
    try {
      await api("/cases/" + c.id, { ...c, status: "Archived" }, "PATCH");
      qc.invalidateQueries({ queryKey: ["cases"] });
      notify("Case archived");
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  return (
    <>
      <Heading
        title="Investigation cases"
        description="Organize the questions. Follow the evidence."
      >
        {user!.role !== "VIEWER" && (
          <Button onClick={() => setEdit(null)}>
            <Plus size={16} />
            New case
          </Button>
        )}
      </Heading>
      <div className="toolbar">
        <SearchBox
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(0);
          }}
          placeholder="Search investigations…"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All statuses</option>
          {["Open", "In Progress", "Under Review", "Completed", "Archived"].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </select>
        <span>{data.length} cases on this page</span>
      </div>
      <ErrorState error={error} />
      {isLoading ? (
        <Loading />
      ) : data.length ? (
        <div className="case-grid">
          {data.map((c) => (
            <article className="case-card" key={c.id}>
              <div className="case-card-top">
                <span className="case-icon">
                  <FolderKanban size={23} />
                </span>
                <Badge>{c.priority}</Badge>
              </div>
              <small className="mono">
                CASE / {c.id.slice(0, 8).toUpperCase()}
              </small>
              <h3>{c.title}</h3>
              <p>{c.description || "No description recorded."}</p>
              <div className="case-meta">
                <Badge>{c.status}</Badge>
                <span>{new Date(c.created).toLocaleDateString()}</span>
              </div>
              <div className="case-actions">
                <Link to="/app/images" onClick={() => setCaseId(c.id)}>
                  Open investigation <ArrowUpRight size={15} />
                </Link>
                {user!.role !== "VIEWER" && (
                  <>
                    <button onClick={() => setEdit(c)}>Edit</button>
                    <button
                      aria-label="Archive case"
                      onClick={() => archive(c)}
                    >
                      <Archive size={15} />
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title="A new investigation starts with a question"
          text="Create your first case to organize disk images, discoveries, and evidence."
          action={
            user!.role !== "VIEWER" ? (
              <Button onClick={() => setEdit(null)}>
                <Plus size={16} />
                Create a case
              </Button>
            ) : undefined
          }
        />
      )}
      <Pagination page={page} setPage={setPage} more={data.length === 25} />
      <Modal
        title={edit ? "Edit investigation" : "New investigation"}
        open={edit !== undefined}
        onClose={() => setEdit(undefined)}
      >
        <form onSubmit={save}>
          <Field label="Case title">
            <input
              name="title"
              defaultValue={edit?.title}
              required
              maxLength={200}
            />
          </Field>
          <Field label="Description">
            <textarea
              name="description"
              defaultValue={edit?.description}
              rows={3}
            />
          </Field>
          <Field label="Investigation objectives">
            <textarea
              name="objectives"
              defaultValue={edit?.objectives}
              rows={2}
            />
          </Field>
          <div className="form-row">
            <Field label="Priority">
              <select name="priority" defaultValue={edit?.priority || "Medium"}>
                {["Low", "Medium", "High", "Critical"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select name="status" defaultValue={edit?.status || "Open"}>
                {[
                  "Open",
                  "In Progress",
                  "Under Review",
                  "Completed",
                  "Archived",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
          </div>
          {staff.length > 0 && (
            <Field label="Assigned investigator">
              <select name="owner_id" defaultValue={edit?.owner_id || user!.id}>
                {staff
                  .filter((u) => u.active)
                  .map((u) => (
                    <option value={u.id} key={u.id}>
                      {u.name} · {u.role}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <Button className="full" disabled={busy}>
            {busy ? "Saving…" : "Save investigation"}
            <ArrowRight size={16} />
          </Button>
        </form>
      </Modal>
    </>
  );
}
function SearchBox({
  value,
  onChange,
  placeholder = "Search records…",
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="searchbox">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
function Pagination({
  page,
  setPage,
  more,
}: {
  page: number;
  setPage: (n: number) => void;
  more: boolean;
}) {
  return (
    <div className="pagination">
      <Button
        size="sm"
        variant="outline"
        disabled={!page}
        onClick={() => setPage(page - 1)}
      >
        <ChevronLeft size={14} />
        Previous
      </Button>
      <span>Page {page + 1}</span>
      <Button
        size="sm"
        variant="outline"
        disabled={!more}
        onClick={() => setPage(page + 1)}
      >
        Next
        <ChevronRight size={14} />
      </Button>
    </div>
  );
}
function NeedCase() {
  return (
    <Empty
      title="Choose your investigation"
      text="Select a case above, or create a case to start an examination."
      action={
        <Link className="btn btn-primary" to="/app/cases">
          Manage cases <ArrowRight size={16} />
        </Link>
      }
    />
  );
}
function useRecords(kind: string, q = "", page = 0, parent = "") {
  const { caseId } = useContext(Workspace);
  return useQuery<{ items: Row[]; total: number }>({
    queryKey: ["records", caseId, kind, q, page, parent],
    queryFn: () =>
      api(
        `/records?case_id=${caseId}&kind=${kind}&q=${encodeURIComponent(q)}&offset=${page * 50}&limit=50&parent_id=${parent}`,
      ),
    enabled: !!caseId,
    refetchInterval: kind === "job" ? 2500 : 10000,
  });
}
const artifactInfo: Record<string, [string, string, string]> = {
  image: [
    "Disk images",
    "The source of every discovery. Preserved, fingerprinted, and ready to examine.",
    "RAW, DD, IMG · E01 requires libewf",
  ],
  metadata: [
    "Metadata analyzer",
    "Read the details embedded in your files. No missing fields are inferred.",
    "Pillow image and EXIF metadata · other document metadata limited",
  ],
  hash: [
    "Hash calculator",
    "A precise fingerprint. A documented integrity check.",
    "MD5 · SHA-1 · SHA-256 · SHA-512",
  ],
  evidence: [
    "Evidence repository",
    "The facts you collect. The integrity you preserve.",
    "Originals and extracted artifacts remain separate",
  ],
};
function Artifacts({ kind }: { kind: string }) {
  const { caseId } = useContext(Workspace),
    { user } = useContext(Auth),
    notify = useContext(Toast),
    qc = useQueryClient();
  const [q, setQ] = useState(""),
    [page, setPage] = useState(0),
    [progress, setProgress] = useState<number | null>(null),
    [selected, setSelected] = useState<Row | null>(null),
    [reason, setReason] = useState("Investigation examination"),
    [expected, setExpected] = useState(""),
    [algorithm, setAlgorithm] = useState("sha256"),
    [busy, setBusy] = useState(false);
  const { data, error, isLoading } = useRecords(kind, q, page);
  const { data: jobs } = useRecords("job");
  const [title, description, hint] = artifactInfo[kind];
  async function add(file?: File) {
    if (!file) return;
    setProgress(0);
    try {
      await upload(caseId, kind, file, setProgress);
      qc.invalidateQueries({ queryKey: ["records"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      notify("File collected and SHA-256 recorded");
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setProgress(null);
    }
  }
  async function act(path: string, body: any) {
    setBusy(true);
    try {
      const r = await api(path, body);
      qc.invalidateQueries({ queryKey: ["records"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      notify(
        r.status === "Mismatch"
          ? "Integrity mismatch detected"
          : "Operation recorded",
        r.status === "Mismatch",
      );
      return r;
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading title={title} description={description}>
        {caseId && user!.role !== "VIEWER" && (
          <label
            className={
              "btn btn-primary upload-button " +
              (progress !== null ? "disabled" : "")
            }
          >
            <Upload size={16} />
            {progress !== null
              ? `Uploading ${progress}%`
              : "Upload " + (kind === "image" ? "disk image" : "file")}
            <input
              type="file"
              disabled={progress !== null}
              accept={kind === "image" ? ".raw,.dd,.img,.e01" : undefined}
              onChange={(e) => {
                add(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </Heading>
      {!caseId ? (
        <NeedCase />
      ) : (
        <>
          <div className="info-strip">
            <ShieldCheck size={17} />
            {hint}
            <span>Read-only original storage</span>
          </div>
          {progress !== null && (
            <div className="progress">
              <div style={{ width: progress + "%" }} />
            </div>
          )}
          <div className="toolbar">
            <SearchBox
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(0);
              }}
            />
            <span>{data?.total || 0} stored records</span>
          </div>
          <ErrorState error={error} />
          {isLoading ? (
            <Loading />
          ) : data?.items.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name / fingerprint</th>
                    <th>Size</th>
                    <th>Status</th>
                    <th>Collected (UTC)</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <button
                          className="file-name"
                          onClick={() => setSelected(r)}
                        >
                          <span className="file-icon">
                            {kind === "image" ? (
                              <HardDrive size={19} />
                            ) : (
                              <File size={19} />
                            )}
                          </span>
                          <span>
                            <strong>{r.name}</strong>
                            <small className="mono">
                              {r.sha256?.slice(0, 24)}…
                            </small>
                          </span>
                        </button>
                      </td>
                      <td>{bytes(r.size)}</td>
                      <td>
                        <Badge>{r.status}</Badge>
                      </td>
                      <td>{date(r.created)}</td>
                      <td>
                        <div className="row-actions">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelected(r)}
                          >
                            Inspect <ArrowUpRight size={13} />
                          </Button>
                          {kind === "image" && user!.role !== "VIEWER" && (
                            <Button
                              disabled={busy}
                              size="sm"
                              onClick={() =>
                                act("/images/" + r.id + "/jobs", {
                                  operation: "analyze",
                                })
                              }
                            >
                              <Play size={13} />
                              Analyze
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title={
                "No " +
                (kind === "image"
                  ? "disk images"
                  : kind === "hash"
                    ? "hash calculations"
                    : kind === "metadata"
                      ? "metadata examinations"
                      : "evidence items") +
                " yet"
              }
              text="Upload an authorized file to begin. Findings will come from your actual evidence."
            />
          )}
          <Pagination
            page={page}
            setPage={setPage}
            more={!!data && data.total > (page + 1) * 50}
          />
          {kind === "image" && (
            <>
              <Partitions />
              <Jobs jobs={jobs?.items || []} />
            </>
          )}
        </>
      )}
      <Modal
        title={selected?.name || "Artifact details"}
        open={!!selected}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <>
            <div className="detail-summary">
              <Badge>{selected.status}</Badge>
              <span>{bytes(selected.size)}</span>
              <span>{selected.kind}</span>
            </div>
            <Field label="SHA-256">
              <code className="hash-block">
                {selected.sha256 || "Not recorded"}
              </code>
            </Field>
            <Details value={selected.details} />
            <Field label="Access / operation reason">
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                minLength={3}
              />
            </Field>
            <div className="form-row">
              <Field label="Algorithm">
                <select
                  value={algorithm}
                  onChange={(e) => setAlgorithm(e.target.value)}
                >
                  {["sha256", "sha512", "sha1", "md5"].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </Field>
              <Field label="Expected hash (optional)">
                <input
                  value={expected}
                  onChange={(e) => setExpected(e.target.value)}
                  placeholder="Use recorded SHA-256 if empty"
                />
              </Field>
            </div>
            <div className="modal-actions">
              {user!.role !== "VIEWER" && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    act("/records/" + selected.id + "/verify", {
                      algorithm,
                      expected,
                    })
                  }
                >
                  <Fingerprint size={16} />
                  Verify integrity
                </Button>
              )}
              <Button
                variant="outline"
                disabled={reason.trim().length < 3}
                onClick={() => download(selected, reason)}
              >
                <Download size={16} />
                Download
              </Button>
              <Link
                className="btn btn-outline"
                to={"/app/hex?record=" + selected.id}
              >
                Inspect bytes
              </Link>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
function Details({ value }: { value: any }) {
  return (
    <div className="details">
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}
function Partitions() {
  const { data } = useRecords("partition");
  return data?.items.length ? (
    <Panel
      title="Partition map"
      sub="Detected volumes and filesystem geometry. Offsets are bytes; source images remain read-only."
    >
      <div className="partition-map">
        {data.items.map((r) => (
          <div key={r.id}>
            <div
              className={
                "partition-volume " + (r.details.error ? "unsupported" : "")
              }
            >
              <HardDrive size={18} />
              <strong>{r.details.filesystem || "Unsupported volume"}</strong>
              <span>{r.details.description}</span>
            </div>
            <div className="partition-geometry">
              <span>
                Offset <code>{r.details.offset.toLocaleString()}</code>
              </span>
              <span>
                Sector size <code>{r.details.sector_size} B</code>
              </span>
              {r.details.block_count && (
                <span>
                  Filesystem size{" "}
                  <code>
                    {bytes(r.details.block_size * r.details.block_count)}
                  </code>
                </span>
              )}
            </div>
            {r.details.error && (
              <p className="partition-error">{r.details.error}</p>
            )}
          </div>
        ))}
      </div>
    </Panel>
  ) : null;
}
function Jobs({ jobs }: { jobs: Row[] }) {
  const notify = useContext(Toast),
    qc = useQueryClient();
  async function cancel(id: string) {
    try {
      await api("/jobs/" + id + "/cancel", {});
      qc.invalidateQueries({ queryKey: ["records"] });
      notify("Cancellation requested");
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  return jobs.length ? (
    <Panel
      title="Analysis jobs"
      sub="Native analysis reports actual completion or explicit errors"
    >
      <div className="job-list">
        {jobs.map((j) => (
          <div key={j.id}>
            <div className="job-status-icon">
              {["Queued", "Running"].includes(j.status) ? (
                <LoaderCircle size={18} className="spin" />
              ) : (
                <Activity size={18} />
              )}
            </div>
            <div>
              <strong>{j.name}</strong>
              <small>
                {j.details.error ||
                  JSON.stringify(
                    j.details.result || {
                      note: "Background job; progress is indeterminate",
                    },
                  )}
              </small>
            </div>
            <Badge>{j.status}</Badge>
            {["Running", "Queued"].includes(j.status) && (
              <Button variant="ghost" size="sm" onClick={() => cancel(j.id)}>
                <Square size={13} />
                Cancel
              </Button>
            )}
          </div>
        ))}
      </div>
    </Panel>
  ) : null;
}
function Explorer({ deleted = false }: { deleted?: boolean }) {
  const { caseId } = useContext(Workspace),
    { user } = useContext(Auth),
    notify = useContext(Toast),
    qc = useQueryClient();
  const [q, setQ] = useState(""),
    [page, setPage] = useState(0),
    [image, setImage] = useState(""),
    [folder, setFolder] = useState(""),
    [selected, setSelected] = useState<Row | null>(null),
    [checked, setChecked] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [reason, setReason] = useState("Authorized file recovery");
  const { data: images } = useRecords("image"),
    { data, error, isLoading } = useQuery<{ items: Row[]; total: number }>({
      queryKey: ["files", caseId, deleted, q, page, image, folder],
      queryFn: () =>
        api(
          `/records?case_id=${caseId}&kind=file&status=${deleted ? "Deleted" : ""}&q=${encodeURIComponent(q || folder)}&parent_id=${image}&offset=${page * 50}&limit=50`,
        ),
      enabled: !!caseId,
    });
  const { data: recovered } = useRecords("recovered");
  async function recover(ids: string[]) {
    setBusy(true);
    try {
      let done = 0;
      for (const id of ids) {
        await api("/files/" + id + "/extract", { reason });
        done++;
      }
      notify(
        `${done} file(s) extracted. Verify content before drawing conclusions.`,
      );
      setChecked([]);
      qc.invalidateQueries({ queryKey: ["records"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function collect(r: Row) {
    try {
      await api("/records/" + r.id + "/bookmark", { reason });
      notify("Artifact collected as evidence");
      qc.invalidateQueries({ queryKey: ["records"] });
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  return (
    <>
      <Heading
        title={deleted ? "Deleted file recovery" : "Forensic file explorer"}
        description={
          deleted
            ? "Recover available content. Understand what the result can — and cannot — establish."
            : "Explore the actual contents of your analyzed disk images."
        }
      >
        {checked.length > 0 && user!.role !== "VIEWER" && (
          <Button disabled={busy} onClick={() => recover(checked)}>
            <RotateCcw size={16} />
            Extract {checked.length} selected
          </Button>
        )}
      </Heading>
      {!caseId ? (
        <NeedCase />
      ) : (
        <>
          <div className="info-strip">
            <Shield size={17} />
            {deleted
              ? "Deleted entries are candidates. Recoverability is unverified until extraction; full length does not prove original content."
              : "All source timestamps are UTC. Missing timestamps stay missing. Select a file to inspect its source metadata."}
          </div>
          <div className="toolbar">
            <SearchBox
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(0);
              }}
              placeholder="Search file names…"
            />
            <select
              aria-label="Source image"
              value={image}
              onChange={(e) => {
                setImage(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All disk images</option>
              {images?.items.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <span>{data?.total || 0} entries</span>
          </div>
          <ErrorState error={error} />
          <div className="explorer-layout">
            <aside className="folder-tree">
              <h4>
                <Folder size={15} /> Path navigation
              </h4>
              <button
                className={!folder ? "active" : ""}
                onClick={() => {
                  setFolder("");
                  setPage(0);
                }}
              >
                <HardDrive size={15} /> All indexed paths
              </button>
              {Array.from(
                new Set(
                  (data?.items || []).map(
                    (r) =>
                      r.details.full_path?.split("/").slice(0, -1).join("/") ||
                      "/",
                  ),
                ),
              ).map((p) => (
                <button
                  key={p}
                  className={folder === p ? "active" : ""}
                  onClick={() => {
                    setFolder(p);
                    setPage(0);
                  }}
                >
                  <Folder size={14} />
                  <span>{p}</span>
                </button>
              ))}
              <small>
                Folders from the current result page. Search supports names;
                paths are shown on each entry.
              </small>
            </aside>
            <div>
              {isLoading ? (
                <Loading />
              ) : data?.items.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th></th>
                        <th>File / path</th>
                        <th>Size</th>
                        <th>Status</th>
                        <th>Modified (UTC)</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <input
                              aria-label={"Select " + r.name}
                              type="checkbox"
                              disabled={
                                r.details.directory || user!.role === "VIEWER"
                              }
                              checked={checked.includes(r.id)}
                              onChange={(e) =>
                                setChecked(
                                  e.target.checked
                                    ? [...checked, r.id]
                                    : checked.filter((x) => x !== r.id),
                                )
                              }
                            />
                          </td>
                          <td>
                            <button
                              className="file-name"
                              onClick={() => setSelected(r)}
                            >
                              <span className="file-icon">
                                {r.details.directory ? (
                                  <Folder size={18} />
                                ) : (
                                  <File size={18} />
                                )}
                              </span>
                              <span>
                                <strong>{r.name}</strong>
                                <small>{r.details.full_path}</small>
                              </span>
                            </button>
                          </td>
                          <td>{bytes(r.size)}</td>
                          <td>
                            <Badge>{r.status}</Badge>
                          </td>
                          <td>
                            {r.details.mtime
                              ? date(
                                  new Date(
                                    r.details.mtime * 1000,
                                  ).toISOString(),
                                )
                              : "Unavailable"}
                          </td>
                          <td>
                            {!r.details.directory &&
                              user!.role !== "VIEWER" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => recover([r.id])}
                                >
                                  Extract <Download size={13} />
                                </Button>
                              )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title={
                    deleted
                      ? "No deleted entries indexed"
                      : "No files indexed yet"
                  }
                  text="Analyze an uploaded disk image to build a real filesystem inventory."
                  action={
                    <Link className="btn btn-outline" to="/app/images">
                      Go to disk images <ArrowRight size={16} />
                    </Link>
                  }
                />
              )}
            </div>
          </div>
          <Pagination
            page={page}
            setPage={setPage}
            more={!!data && data.total > (page + 1) * 50}
          />
          <Field label="Reason for extraction / evidence collection">
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {(recovered?.items.length || 0) > 0 && (
            <Panel
              title="Extraction history"
              sub="Artifacts are saved separately from original images"
            >
              <div className="simple-list">
                {recovered!.items.map((r) => (
                  <div key={r.id}>
                    <File size={18} />
                    <div>
                      <strong>{r.name}</strong>
                      <small>
                        {r.sha256} · {bytes(r.size)}
                      </small>
                    </div>
                    <Badge>{r.status}</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => download(r, reason)}
                    >
                      <Download size={14} />
                      Export
                    </Button>
                    {user!.role !== "VIEWER" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => collect(r)}
                      >
                        <Bookmark size={14} />
                        Collect
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </>
      )}
      <Modal
        title={selected?.name || "File metadata"}
        open={!!selected}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <>
            <div className="info-box">
              Filesystem metadata only. Extract content to inspect bytes or
              export a working artifact.
            </div>
            <Details value={selected.details} />
          </>
        )}
      </Modal>
    </>
  );
}
function Carving() {
  const { caseId } = useContext(Workspace),
    { user } = useContext(Auth),
    notify = useContext(Toast),
    qc = useQueryClient();
  const { data: images } = useRecords("image"),
    { data: carved } = useRecords("carved"),
    { data: jobs } = useRecords("job");
  const [busy, setBusy] = useState(false);
  async function start(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      await api("/images/" + d.image + "/jobs", {
        operation: "carve",
        start: Number(d.start),
        length: Number(d.length) * 1048576,
      });
      qc.invalidateQueries({ queryKey: ["records"] });
      notify("Bounded carving job queued");
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="File carving"
        description="Find signatures beyond the filesystem. Validate every candidate."
      />
      {!caseId ? (
        <NeedCase />
      ) : (
        <>
          <div className="info-strip">
            <Scissors size={17} />
            JPG · PNG · PDF · ZIP · GIF
            <span>
              256 MiB maximum scope · 16 MiB candidate cap · 200 candidates
            </span>
          </div>
          <Panel
            title="Configure a bounded scan"
            sub="Raw image byte offsets only. E01 containers must first be converted externally."
          >
            <form onSubmit={start} className="inline-form">
              <Field label="Source disk image">
                <select name="image" required>
                  <option value="">Select raw image</option>
                  {images?.items
                    .filter((r) => !r.name.toLowerCase().endsWith(".e01"))
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Start offset (bytes)">
                <input
                  type="number"
                  name="start"
                  defaultValue="0"
                  min="0"
                  required
                />
              </Field>
              <Field label="Scan length (MiB)">
                <input
                  type="number"
                  name="length"
                  defaultValue="16"
                  min="1"
                  max="256"
                  required
                />
              </Field>
              <Button disabled={busy || user!.role === "VIEWER"}>
                <Play size={16} />
                Start scan
              </Button>
            </form>
          </Panel>
          <Jobs
            jobs={
              jobs?.items.filter((r) => r.details.operation === "carve") || []
            }
          />
          <Panel
            title="Carved artifacts"
            sub="Format validation does not establish original authenticity. PDF candidates are not structurally validated."
          >
            {carved?.items.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Offset</th>
                      <th>Size</th>
                      <th>Validation</th>
                      <th>Export</th>
                    </tr>
                  </thead>
                  <tbody>
                    {carved.items.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.name}</strong>
                          <small className="table-small mono">
                            {r.sha256?.slice(0, 24)}…
                          </small>
                        </td>
                        <td className="mono">
                          0x{r.details.offset.toString(16)}
                        </td>
                        <td>{bytes(r.size)}</td>
                        <td>
                          <Badge>{r.status}</Badge>
                          {r.details.duplicate && (
                            <small>Duplicate content</small>
                          )}
                        </td>
                        <td>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => download(r)}
                          >
                            <Download size={14} />
                            Export
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty
                title="No carved candidates"
                text="Configure a scan to search your image for supported file signatures."
              />
            )}
          </Panel>
        </>
      )}
    </>
  );
}
function HexViewer() {
  const { caseId } = useContext(Workspace),
    notify = useContext(Toast);
  const { data: images } = useRecords("image"),
    { data: evidence } = useRecords("evidence"),
    { data: recovered } = useRecords("recovered");
  const [id, setId] = useState(
      new URLSearchParams(location.search).get("record") || "",
    ),
    [offset, setOffset] = useState(0),
    [input, setInput] = useState("0"),
    [query, setQuery] = useState(""),
    [mode, setMode] = useState("text"),
    [selected, setSelected] = useState<number | null>(null);
  const { data, error } = useQuery({
    queryKey: ["hex", id, offset],
    queryFn: () => api(`/records/${id}/hex?offset=${offset}&length=256`),
    enabled: !!id && !!caseId,
  });
  useEffect(() => {
    setId(new URLSearchParams(location.search).get("record") || "");
    setOffset(0);
  }, [caseId]);
  const all = [
    ...(images?.items || []),
    ...(evidence?.items || []),
    ...(recovered?.items || []),
  ];
  async function search() {
    try {
      const r = await api(
        `/records/${id}/search?query=${encodeURIComponent(query)}&mode=${mode}&start=${offset}`,
      );
      if (r.offset !== null) {
        setOffset(r.offset);
        setInput(String(r.offset));
        notify("Match at byte " + r.offset);
      } else
        notify("No match in this 16 MiB scope; scope ends at " + r.scope_end);
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  return (
    <>
      <Heading
        title="Hex viewer"
        description="A closer look at the bytes. Bounded, paginated, and always read-only."
      />
      {!caseId ? (
        <NeedCase />
      ) : (
        <>
          <div className="toolbar">
            <select
              aria-label="Artifact to inspect"
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">Select an artifact</option>
              {all.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Byte offset"
              className="offset-input mono"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Offset: 0 or 0x100"
            />
            <Button
              variant="outline"
              onClick={() => {
                const n = Number(input);
                if (Number.isSafeInteger(n) && n >= 0) setOffset(n);
                else notify("Enter a valid nonnegative offset", true);
              }}
            >
              Go to offset
            </Button>
            {data && <Badge>{data.signature}</Badge>}
          </div>
          <div className="toolbar">
            <SearchBox
              value={query}
              onChange={setQuery}
              placeholder="Find text or hexadecimal bytes…"
            />
            <select
              aria-label="Search encoding"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="text">UTF-8 text</option>
              <option value="hex">Hexadecimal</option>
            </select>
            <Button disabled={!id || !query} onClick={search}>
              <Search size={15} />
              Search 16 MiB
            </Button>
          </div>
          <ErrorState error={error} />
          {data ? (
            <Panel
              title="Read-only byte inspection"
              sub={`${bytes(data.size)} total · offset ${offset} · selected byte ${selected === null ? "none" : offset + selected}`}
              action={<Badge>256 bytes / page</Badge>}
            >
              <div className="hex-table">
                <div className="hex-header">
                  <span>OFFSET</span>
                  <span>00 01 02 03 04 05 06 07 08 09 0A 0B 0C 0D 0E 0F</span>
                  <span>ASCII</span>
                </div>
                {Array.from(
                  { length: Math.ceil(data.hex.length / 32) },
                  (_, i) => (
                    <div className="hex-row" key={i}>
                      <span className="hex-offset">
                        {(offset + i * 16)
                          .toString(16)
                          .padStart(8, "0")
                          .toUpperCase()}
                      </span>
                      <div>
                        {(
                          data.hex.slice(i * 32, (i + 1) * 32).match(/.{2}/g) ||
                          []
                        ).map((b: string, j: number) => (
                          <button
                            key={j}
                            className={
                              selected === i * 16 + j ? "selected" : ""
                            }
                            onClick={() => setSelected(i * 16 + j)}
                          >
                            {b.toUpperCase()}
                          </button>
                        ))}
                      </div>
                      <span className="hex-ascii">
                        {data.ascii.slice(i * 16, (i + 1) * 16)}
                      </span>
                    </div>
                  ),
                )}
              </div>
              <div className="pagination">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!offset}
                  onClick={() => {
                    setOffset(Math.max(0, offset - 256));
                    setInput(String(Math.max(0, offset - 256)));
                  }}
                >
                  Previous bytes
                </Button>
                <span>0x{offset.toString(16).toUpperCase()}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={offset + 256 >= data.size}
                  onClick={() => {
                    setOffset(offset + 256);
                    setInput(String(offset + 256));
                  }}
                >
                  Next bytes
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setOffset(Math.max(0, data.size - 256));
                    setInput(String(Math.max(0, data.size - 256)));
                  }}
                >
                  Inspect footer
                </Button>
              </div>
            </Panel>
          ) : (
            <Empty
              title="Look beneath the file"
              text="Select an image, evidence item, or extracted file to inspect its bytes."
            />
          )}
        </>
      )}
    </>
  );
}
function Timeline() {
  const { user } = useContext(Auth);
  const { caseId } = useContext(Workspace),
    notify = useContext(Toast);
  const [q, setQ] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [page, setPage] = useState(0);
  const { data, error, isLoading } = useQuery({
    queryKey: ["timeline", caseId, q, start, end, page],
    queryFn: () =>
      api(
        `/timeline?case_id=${caseId}&q=${encodeURIComponent(q)}&start=${start}&end=${end}&offset=${page * 100}`,
      ),
    enabled: !!caseId,
  });
  async function csv() {
    try {
      const r = await api("/reports", {
        case_id: caseId,
        kind: "timeline",
        format: "csv",
      });
      download(r);
      notify(
        "Full case activity CSV generated; view filters are not applied to report exports.",
      );
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  return (
    <>
      <Heading
        title="Forensic timeline"
        description="Source timestamps and investigator actions, in one chronological record."
      >
        <Button
          disabled={!caseId || user!.role === "VIEWER"}
          variant="outline"
          onClick={csv}
        >
          <Download size={16} />
          Export case CSV
        </Button>
      </Heading>
      {!caseId ? (
        <NeedCase />
      ) : (
        <>
          <div className="info-strip">
            <Clock size={17} />
            Timestamps shown in UTC. Metadata change time is not a deletion
            time.
          </div>
          <div className="toolbar">
            <SearchBox
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(0);
              }}
              placeholder="Search events or classifications…"
            />
            <input
              aria-label="Start date"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setPage(0);
              }}
            />
            <input
              aria-label="End date"
              type="date"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                setPage(0);
              }}
            />
            <span>{data?.total || 0} events</span>
          </div>
          <ErrorState error={error} />
          {isLoading ? (
            <Loading />
          ) : data?.items.length ? (
            <div className="timeline">
              {data.items.map((r: any) => (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={r.id}
                >
                  <span className="timeline-point">
                    <Clock size={15} />
                  </span>
                  <div>
                    <small>{date(r.time)}</small>
                    <h3>{r.name}</h3>
                    <Badge>{r.type}</Badge>
                    {r.actor && (
                      <span className="mono actor">
                        Actor {r.actor.slice(0, 8)}
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <Empty
              title="No events in this view"
              text="Source timestamps and investigation actions appear as evidence is analyzed."
            />
          )}
          <Pagination
            page={page}
            setPage={setPage}
            more={(data?.total || 0) > (page + 1) * 100}
          />
        </>
      )}
    </>
  );
}
function Custody() {
  const { caseId } = useContext(Workspace),
    { user } = useContext(Auth),
    notify = useContext(Toast),
    qc = useQueryClient();
  const { data: evidence } = useRecords("evidence");
  const { data = [], error } = useQuery<any[]>({
    queryKey: ["custody", caseId],
    queryFn: () => api("/logs?case_id=" + caseId + "&kind=custody&limit=200"),
    enabled: !!caseId,
  });
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = e.currentTarget;
    try {
      await api("/notes", {
        ...Object.fromEntries(new FormData(form)),
        case_id: caseId,
        kind: "custody",
      });
      form.reset();
      qc.invalidateQueries({ queryKey: ["custody"] });
      notify("Custody event appended");
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Chain of custody"
        description="Who, what, when, and why. A record that follows the evidence."
      />
      {!caseId ? (
        <NeedCase />
      ) : (
        <>
          <div className="info-strip">
            <Link2 size={17} />
            Custody entries are append-only through application APIs. This is
            not a claim of legal admissibility.
          </div>
          {user!.role !== "VIEWER" && (
            <Panel
              title="Record a custody event"
              sub="Include the recipient, transfer or access reason, and any relevant details."
            >
              <form onSubmit={save} className="inline-form">
                <Field label="Evidence item">
                  <select required name="record_id">
                    <option value="">Select evidence</option>
                    {evidence?.items.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Custody event / transfer reason">
                  <input
                    required
                    minLength={3}
                    name="name"
                    placeholder="Transferred to [investigator] for [reason]"
                  />
                </Field>
                <Button disabled={busy}>
                  <Plus size={16} />
                  Append record
                </Button>
              </form>
            </Panel>
          )}
          <ErrorState error={error} />
          <LogTable rows={data} />
        </>
      )}
    </>
  );
}
function LogTable({ rows }: { rows: any[] }) {
  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Time (UTC)</th>
            <th>Event</th>
            <th>Actor</th>
            <th>Evidence / case</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.id}>
              <td>{date(l.created)}</td>
              <td>{l.action}</td>
              <td className="mono">{l.actor_id.slice(0, 8)}</td>
              <td className="mono">
                {l.record_id?.slice(0, 8) ||
                  l.case_id?.slice(0, 8) ||
                  "Account event"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty
      title="No events recorded"
      text="Evidence access and investigation actions are recorded automatically."
    />
  );
}
function Reports() {
  const { caseId } = useContext(Workspace),
    { user } = useContext(Auth),
    notify = useContext(Toast),
    qc = useQueryClient();
  const { data } = useRecords("report");
  const [busy, setBusy] = useState(false);
  const types = [
    [
      "investigation",
      "Digital forensic investigation",
      "A consolidated account of case scope, evidence, and findings.",
    ],
    [
      "disk",
      "Disk image analysis",
      "Partitions and actual filesystem inventory.",
    ],
    [
      "recovery",
      "Deleted file recovery",
      "Extraction results, carved candidates, and their limitations.",
    ],
    [
      "metadata",
      "File metadata",
      "Available embedded details and recorded hashes.",
    ],
    [
      "integrity",
      "Evidence integrity",
      "Hash calculations and comparison results.",
    ],
    [
      "custody",
      "Chain of custody",
      "Evidence handling, access, and transfer events.",
    ],
    [
      "timeline",
      "Investigation timeline",
      "Recorded investigation activities.",
    ],
  ];
  async function create(kind: string, format: string) {
    setBusy(true);
    try {
      const r = await api("/reports", { case_id: caseId, kind, format });
      qc.invalidateQueries({ queryKey: ["records"] });
      download(r);
      notify("Report generated from stored case records");
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Investigation reports"
        description="Turn your recorded findings into a clear, professional account."
      />
      {!caseId ? (
        <NeedCase />
      ) : (
        <>
          <div className="report-grid">
            {types.map(([kind, title, copy], i) => (
              <article className="report-card" key={kind}>
                <span className="report-number">0{i + 1}</span>
                <FileText size={24} />
                <h3>{title}</h3>
                <p>{copy}</p>
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || user!.role === "VIEWER"}
                    onClick={() => create(kind, "pdf")}
                  >
                    <Download size={14} />
                    PDF report
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy || user!.role === "VIEWER"}
                    onClick={() => create(kind, "csv")}
                  >
                    CSV <ArrowUpRight size={14} />
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <Panel
            title="Generated reports"
            sub="Stored report artifacts, each with its own SHA-256 fingerprint"
          >
            {data?.items.length ? (
              <div className="simple-list">
                {data.items.map((r) => (
                  <div key={r.id}>
                    <FileText size={19} />
                    <div>
                      <strong>{r.name}</strong>
                      <small>
                        {date(r.created)} · {bytes(r.size)}
                      </small>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => download(r)}
                    >
                      <Download size={14} />
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                title="Ready when your findings are"
                text="Generate a report above. Only actual stored records are included."
              />
            )}
          </Panel>
        </>
      )}
    </>
  );
}
function UsersPage({ staff = false }: { staff?: boolean }) {
  const { user } = useContext(Auth),
    notify = useContext(Toast),
    qc = useQueryClient();
  const [q, setQ] = useState(""),
    [open, setOpen] = useState(false),
    [edit, setEdit] = useState<User | null>(null),
    [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState("");
  useEffect(() => {
    setTicket("");
  }, [edit, open]);
  async function issueTicket() {
    if (!edit) return;
    setBusy(true);
    try {
      const result = await api("/users/" + edit.id + "/reset-ticket", {});
      setTicket(result.token);
      notify(
        "Single-use reset ticket issued. Deliver it securely to the account owner.",
      );
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  const { data = [], error } = useQuery<User[]>({
    queryKey: ["users", q],
    queryFn: () => api("/users?q=" + encodeURIComponent(q)),
  });
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(
        edit ? "/users/" + edit.id : "/users",
        edit
          ? {
              ...data,
              active: data.active === "on",
              revoke: data.revoke === "on",
            }
          : data,
        edit ? "PATCH" : "POST",
      );
      qc.invalidateQueries({ queryKey: ["users"] });
      setOpen(false);
      setEdit(null);
      notify("Staff account saved");
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title={staff ? "Staff management" : "User management"}
        description="The right access, for the right investigator."
      >
        {user!.role === "SUPER_ADMIN" && (
          <Button
            onClick={() => {
              setEdit(null);
              setOpen(true);
            }}
          >
            <Plus size={16} />
            Create staff account
          </Button>
        )}
      </Heading>
      <div className="toolbar">
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search staff by name or email…"
        />
        <span>{data.length} accounts</span>
      </div>
      <ErrorState error={error} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Team member</th>
              <th>Role</th>
              <th>Status</th>
              <th>Access</th>
            </tr>
          </thead>
          <tbody>
            {data.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="file-name">
                    <span className="avatar">
                      {u.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span>
                      <strong>{u.name}</strong>
                      <small>{u.email}</small>
                    </span>
                  </div>
                </td>
                <td>
                  <Badge>{u.role.replaceAll("_", " ")}</Badge>
                </td>
                <td>
                  <span
                    className={"status-dot " + (u.active ? "" : "inactive")}
                  />
                  {u.active ? "Active" : "Inactive"}
                </td>
                <td>
                  {user!.role === "SUPER_ADMIN" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEdit(u);
                        setOpen(true);
                      }}
                    >
                      Manage <ArrowUpRight size={14} />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal
        title={edit ? "Manage staff access" : "Create staff account"}
        open={open}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={save}>
          <Field label="Full name">
            <input required name="name" defaultValue={edit?.name} />
          </Field>
          {!edit && (
            <>
              <Field label="Email">
                <input required name="email" type="email" />
              </Field>
              <Field label="Initial password">
                <input
                  required
                  name="password"
                  type="password"
                  minLength={10}
                />
              </Field>
            </>
          )}
          <Field label="Role">
            <select name="role" defaultValue={edit?.role || "INVESTIGATOR"}>
              {[
                "SUPER_ADMIN",
                "FORENSIC_MANAGER",
                "INVESTIGATOR",
                "VIEWER",
              ].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          {edit && (
            <>
              <label className="checkbox-label">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={edit.active}
                />
                Account active
              </label>
              <label className="checkbox-label">
                <input name="revoke" type="checkbox" />
                Revoke all active sessions
              </label>
              <Button
                type="button"
                variant="outline"
                disabled={busy || !edit.active}
                onClick={issueTicket}
              >
                Issue password reset ticket
              </Button>
              {ticket && (
                <div className="info-box">
                  Single use, expires in 15 minutes. Deliver securely to the
                  account owner for use at /auth/reset.<code>{ticket}</code>
                </div>
              )}
            </>
          )}
          <Button className="full" disabled={busy}>
            Save staff account
            <Check size={16} />
          </Button>
        </form>
      </Modal>
    </>
  );
}
function Audit() {
  const { data = [], error } = useQuery<any[]>({
    queryKey: ["audit"],
    queryFn: () => api("/logs?limit=200"),
  });
  return (
    <>
      <Heading
        title="Audit logs"
        description="Account, administrative, and investigation actions. Latest 200 records."
      />
      <ErrorState error={error} />
      <LogTable rows={data} />
    </>
  );
}
function Health() {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["health"],
    queryFn: () => api("/health"),
  });
  return (
    <>
      <Heading
        title="System health"
        description="Know the capabilities available in this environment."
      >
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw size={16} />
          Refresh
        </Button>
      </Heading>
      <ErrorState error={error} />
      {isLoading ? (
        <Loading />
      ) : (
        data && (
          <div className="health-grid">
            {Object.entries(data).map(([k, v]) => (
              <article key={k}>
                <Database size={21} />
                <span>{k.replaceAll("_", " ")}</span>
                <strong>
                  {typeof v === "boolean"
                    ? v
                      ? "Available"
                      : "Unavailable"
                    : k.includes("bytes") ||
                        k.includes("limit") ||
                        k.includes("quota")
                      ? bytes(Number(v))
                      : String(v)}
                </strong>
              </article>
            ))}
          </div>
        )
      )}
    </>
  );
}
function SettingsPage() {
  const { user } = useContext(Auth),
    { caseId } = useContext(Workspace),
    notify = useContext(Toast),
    qc = useQueryClient();
  const { data: notes } = useRecords("note");
  async function note(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api("/notes", {
        case_id: caseId,
        name: new FormData(form).get("name"),
      });
      form.reset();
      qc.invalidateQueries({ queryKey: ["records"] });
      notify("Investigation note saved");
    } catch (e: any) {
      notify(e.message, true);
    }
  }
  return (
    <>
      <Heading
        title="Workspace settings"
        description="Your identity, investigation context, and working principles."
      />
      <div className="settings-grid">
        <Panel title="Your investigator profile">
          <div className="profile-detail">
            <span className="avatar large">
              {user!.name.slice(0, 2).toUpperCase()}
            </span>
            <h3>{user!.name}</h3>
            <p>{user!.email}</p>
            <Badge>{user!.role}</Badge>
          </div>
        </Panel>
        <Panel title="Evidence handling defaults">
          <div className="settings-list">
            <div>
              <ShieldCheck size={18} />
              <span>Original evidence opened read-only</span>
              <Check size={17} />
            </div>
            <div>
              <Fingerprint size={18} />
              <span>SHA-256 primary integrity algorithm</span>
              <Check size={17} />
            </div>
            <div>
              <Clock size={18} />
              <span>All investigation timestamps in UTC</span>
              <Check size={17} />
            </div>
            <div>
              <Lock size={18} />
              <span>Secure server-side session authorization</span>
              <Check size={17} />
            </div>
          </div>
        </Panel>
      </div>
      <Panel
        title="Investigation notes"
        sub="Notes are saved to the selected case."
      >
        {!caseId ? (
          <NeedCase />
        ) : (
          <>
            {user!.role !== "VIEWER" && (
              <form onSubmit={note} className="note-form">
                <textarea
                  required
                  name="name"
                  rows={3}
                  placeholder="Record observations, questions, and next steps…"
                />
                <Button>
                  Add note <Plus size={15} />
                </Button>
              </form>
            )}
            <div className="notes-list">
              {notes?.items.map((r) => (
                <article key={r.id}>
                  <small>{date(r.created)}</small>
                  <p>{r.name}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </Panel>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  </React.StrictMode>,
);
