import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight, Menu, X, Code2, Palette, Smartphone, Search,
  MessageCircle, Send, LogOut, LayoutDashboard, CheckCircle2,
  Globe2, ShieldCheck, Sparkles, Mail, User, FolderKanban
} from "lucide-react";
import { hasSupabaseConfig, supabase } from "./supabase";
import NotificationBell from "./NotificationBell";
import { CONTACT } from "./contact";

const services = [
  { icon: Code2, title: "Website Development", text: "Responsive, fast websites built around your goals and your audience." },
  { icon: Palette, title: "UI & Website Design", text: "Clear, modern interfaces that make your brand feel memorable." },
  { icon: Smartphone, title: "Website Refresh", text: "Improve an existing website's layout, usability and mobile experience." },
  { icon: Search, title: "Website Maintenance", text: "Practical updates, fixes and ongoing support for your website." }
];

function App() {
  const [page, setPage] = useState("home");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setProfile(null);

      if (event === "SIGNED_IN") setPage("portal");
      if (event === "SIGNED_OUT") setPage("home");
      if (event === "PASSWORD_RECOVERY") setPage("reset-password");
    });

    // Register the listener first so auth changes are not missed during startup.
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setNotice("We could not restore your saved session. Please sign in again.");
      setSession(data?.session ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user || !supabase) { setProfile(null); return; }
    supabase.from("profiles").select("id, full_name, role").eq("id", session.user.id).maybeSingle()
      .then(({ data }) => setProfile(data));
  }, [session]);

  const isAdmin = profile?.role === "admin";
  const navigate = (target) => {
    setPage(target);
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  async function signOut() {
    if (!supabase) {
      setPage("home");
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      setNotice(error.message);
      return;
    }
    setProfile(null);
    setPage("home");
    setNotice("You have been signed out.");
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => navigate("home")} aria-label="Nexora Studios home">
          <span className="brand-mark">N</span>
          <span>NEXORA <b>STUDIOS</b></span>
        </button>
        <button className="menu-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">
          {mobileMenu ? <X /> : <Menu />}
        </button>
        <nav className={mobileMenu ? "nav-links open" : "nav-links"}>
          <button onClick={() => navigate("home")}>Home</button>
          <button onClick={() => navigate("services")}>Services</button>
          <button onClick={() => navigate("work")}>Our approach</button>
          <button onClick={() => navigate("contact")}>Contact</button>
          {session ? (
            <>
              <NotificationBell
                userId={session.user.id}
                destination={isAdmin ? "admin" : "portal"}
                onNavigate={navigate}
              />
              <button onClick={() => navigate("portal")}>Client portal</button>
              {isAdmin && <button onClick={() => navigate("admin")}>Admin</button>}
              <button className="nav-login" onClick={signOut}>Sign out</button>
            </>
          ) : <button className="nav-login" onClick={() => navigate("account")}>Client login</button>}
        </nav>
      </header>

      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}

      {page === "home" && <Home navigate={navigate} />}
      {page === "services" && <Services navigate={navigate} />}
      {page === "work" && <Approach navigate={navigate} />}
      {page === "contact" && <Contact setNotice={setNotice} session={session} />}
      {page === "account" && <Account setNotice={setNotice} navigate={navigate} />}
      {page === "reset-password" && <ResetPassword setNotice={setNotice} navigate={navigate} />}
      {page === "portal" && (session ? <ClientPortal session={session} /> : <Account setNotice={setNotice} navigate={navigate} />)}
      {page === "admin" && (session && isAdmin ? <AdminDashboard /> : <Account setNotice={setNotice} navigate={navigate} />)}

      <Footer navigate={navigate} />
    </div>
  );
}

function Home({ navigate }) {
  return <>
    <main>
      <section className="hero section-wrap">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> INDEPENDENT DIGITAL STUDIO</div>
          <h1>Digital experiences.<br /><em>Exceptionally</em> made.</h1>
          <p className="hero-text">We design and develop modern websites that help ideas grow, brands stand out and businesses move forward.</p>
          <div className="hero-actions">
            <button className="button button-gold" onClick={() => navigate("contact")}>Start a project <ArrowUpRight size={17} /></button>
            <button className="button button-outline" onClick={() => navigate("services")}>Explore services</button>
          </div>
          <div className="hero-proof"><span><CheckCircle2 size={15} /> Thoughtful design</span><span><CheckCircle2 size={15} /> Responsive builds</span><span><CheckCircle2 size={15} /> Clear communication</span></div>
        </div>
        <div className="hero-art" aria-label="Abstract golden geometric artwork">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-core"><span>N</span></div>
          <div className="art-caption"><Sparkles size={15} /> BUILT FOR WHAT'S NEXT</div>
        </div>
      </section>

      <section className="trust-strip"><div className="section-wrap trust-inner"><span>DESIGN WITH PURPOSE</span><i /> <span>DEVELOP WITH CARE</span><i /> <span>BUILT TO GROW</span></div></section>

      <section className="section-wrap section-block">
        <SectionHeading kicker="WHAT WE DO" title={<>Good ideas deserve<br /><em>great websites.</em></>} text="From a first online presence to a complete redesign, we bring design and technology together to create a useful digital experience." />
        <div className="service-grid">
          {services.slice(0, 3).map((item) => <ServiceCard key={item.title} item={item} />)}
        </div>
        <button className="text-link" onClick={() => navigate("services")}>View all services <ArrowUpRight size={16} /></button>
      </section>

      <section className="feature-band"><div className="section-wrap feature-inner"><div><div className="eyebrow">A BETTER WAY TO BUILD</div><h2>Clear process.<br /><em>Real collaboration.</em></h2></div><p>We keep the process straightforward: understand your goals, plan the experience, build carefully and keep you informed along the way.</p><button className="button button-gold" onClick={() => navigate("work")}>How we work <ArrowUpRight size={17} /></button></div></section>

      <section className="section-wrap cta-section"><div className="cta-card"><div className="eyebrow">HAVE AN IDEA?</div><h2>Let's make something<br /><em>worth visiting.</em></h2><p>Tell us what you're planning. We'll take it from there.</p><button className="button button-gold" onClick={() => navigate("contact")}>Talk about your project <ArrowUpRight size={17} /></button></div></section>
    </main>
  </>;
}

function SectionHeading({ kicker, title, text }) {
  return <div className="section-heading"><div><div className="eyebrow">{kicker}</div><h2>{title}</h2></div><p>{text}</p></div>;
}

function ServiceCard({ item }) {
  const Icon = item.icon;
  return <article className="service-card"><div className="service-icon"><Icon size={22} /></div><h3>{item.title}</h3><p>{item.text}</p><span className="card-arrow"><ArrowUpRight size={18} /></span></article>;
}

function Services({ navigate }) {
  return <main className="page-main section-wrap"><div className="eyebrow">OUR SERVICES</div><h1 className="page-title">Digital solutions,<br /><em>thoughtfully delivered.</em></h1><p className="page-intro">Practical web services designed to help you launch, improve and maintain your online presence.</p><div className="service-grid service-grid-four">{services.map((item) => <ServiceCard key={item.title} item={item} />)}</div><div className="inline-cta"><div><h3>Not sure what you need?</h3><p>Tell us your idea and we can discuss a sensible next step.</p></div><button className="button button-gold" onClick={() => navigate("contact")}>Make an enquiry <ArrowUpRight size={17} /></button></div></main>;
}

function Approach({ navigate }) {
  const steps = [
    ["01", "Discover", "We learn about your goals, audience, content and what success should look like."],
    ["02", "Plan & design", "We map out the pages and visual direction before moving into development."],
    ["03", "Build & review", "We develop the site and share progress so you can give feedback."],
    ["04", "Launch & support", "After testing and approval, we help prepare your website for launch."]
  ];
  return <main className="page-main section-wrap"><div className="eyebrow">OUR APPROACH</div><h1 className="page-title">A clear path from<br /><em>idea to online.</em></h1><p className="page-intro">Good collaboration makes better work. Here's how a typical project moves forward.</p><div className="steps-list">{steps.map(([n, title, text]) => <article className="step-row" key={n}><span>{n}</span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div><div className="inline-cta"><div><h3>Ready to take the first step?</h3><p>Send us a little information about your project.</p></div><button className="button button-gold" onClick={() => navigate("contact")}>Start a conversation <ArrowUpRight size={17} /></button></div></main>;
}

function Contact({ setNotice, session }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    service: "Website Development",
    budget: "",
    details: "",
  });
  const [sending, setSending] = useState(false);

  const update = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));

  async function submit(e) {
    e.preventDefault();

    const cleaned = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      service: form.service,
      budget: form.budget.trim(),
      details: form.details.trim(),
    };

    if (!cleaned.name || !cleaned.email || !cleaned.details) {
      setNotice("Please complete your name, email address and project details.");
      return;
    }

    if (cleaned.name.length > 120 || cleaned.email.length > 254 || cleaned.details.length > 5000) {
      setNotice("Some information is too long. Please shorten it and try again.");
      return;
    }

    setSending(true);

    if (!supabase) {
      const subject = encodeURIComponent("Nexora Studios enquiry — " + cleaned.service);
      const body = encodeURIComponent(
        "Name: " + cleaned.name +
        "\nEmail: " + cleaned.email +
        "\nService: " + cleaned.service +
        "\nBudget: " + (cleaned.budget || "Not specified") +
        "\n\nProject details:\n" + cleaned.details
      );
      window.location.href = "mailto:" + CONTACT.primaryEmail + "?subject=" + subject + "&body=" + body;
      setSending(false);
      setNotice("Your email app should open with your enquiry. Connect Supabase to save enquiries in the website dashboard.");
      return;
    }

    try {
      const { data: enquiryId, error: saveError } = await supabase.rpc("create_project_enquiry", {
        p_name: cleaned.name,
        p_email: cleaned.email,
        p_service: cleaned.service,
        p_budget: cleaned.budget || null,
        p_details: cleaned.details,
      });

      if (saveError || !enquiryId) {
        setNotice("Your enquiry could not be saved: " + (saveError?.message || "No enquiry reference was returned."));
        return;
      }

      // The database function returns only this new enquiry's ID, not private enquiry records.
      // Clear the form before requesting the optional email alert.
      setForm({
        name: "",
        email: "",
        service: "Website Development",
        budget: "",
        details: "",
      });

      let notificationFailed = false;
      try {
        const { error: notificationError } = await supabase.functions.invoke("send-enquiry-email", {
          body: { enquiryId },
        });
        notificationFailed = Boolean(notificationError);
      } catch {
        notificationFailed = true;
      }

      if (notificationFailed) {
        setNotice("Your enquiry was saved, but the email alert could not be confirmed. Please also email " + CONTACT.primaryEmail + ".");
      } else {
        setNotice("Your enquiry has been received and the studio has been notified. Thank you.");
      }
    } catch (error) {
      // The database insert may already have succeeded before a notification request failed.
      setNotice("Your enquiry may already be saved, but the email alert could not be confirmed. Please check your inbox or email " + CONTACT.primaryEmail + ".");
    } finally {
      setSending(false);
    }
  }

  return <main className="page-main section-wrap">
    <div className="eyebrow">LET'S TALK</div>
    <h1 className="page-title">Tell us about<br /><em>your next project.</em></h1>
    <p className="page-intro">Share a few details and we'll start a conversation about what you need.</p>
    <div className="contact-layout">
      <form className="form-card" onSubmit={submit}>
        <div className="form-grid">
          <label>Your name<input name="name" value={form.name} onChange={update} placeholder="Full name" maxLength="120" required /></label>
          <label>Email address<input type="email" name="email" value={form.email} onChange={update} placeholder="you@example.com" maxLength="254" required /></label>
          <label>Service<select name="service" value={form.service} onChange={update}>{services.map((s) => <option key={s.title}>{s.title}</option>)}</select></label>
          <label>Estimated budget <span className="optional">(optional)</span><select name="budget" value={form.budget} onChange={update}><option value="">Choose a range</option><option>Under ₦50,000</option><option>₦50,000–₦150,000</option><option>₦150,000–₦300,000</option><option>₦300,000+</option><option>Not sure yet</option></select></label>
          <label className="full-field">Tell us about your project<textarea name="details" value={form.details} onChange={update} placeholder="What would you like to build? What should it help you achieve?" rows="6" maxLength="5000" required /></label>
        </div>
        <button className="button button-gold submit-button" disabled={sending}>{sending ? "Sending..." : "Send enquiry"} <ArrowUpRight size={17} /></button>
        <p className="form-note"><ShieldCheck size={14} /> Your information is used to respond to your enquiry.</p>
      </form>
      <aside className="contact-aside">
        <div className="aside-icon"><Mail /></div>
        <h3>Prefer email?</h3>
        <p>You can contact Nexora Studios directly at the primary email address:</p>
        <a href={"mailto:" + CONTACT.primaryEmail}>{CONTACT.primaryEmail} <ArrowUpRight size={14} /></a>
        <div className="aside-divider" />
        <h3>Other email addresses</h3>
        <div className="studio-emails">
          {CONTACT.emails.filter((email) => email !== CONTACT.primaryEmail).map((email) => (
            <a key={email} href={"mailto:" + email}>{email} <ArrowUpRight size={14} /></a>
          ))}
        </div>
        <div className="aside-divider" />
        <h3>What happens next?</h3>
        <p>Your enquiry is saved to the studio workspace. Once email notifications are configured, a notification is sent to the primary inbox so the studio can follow up.</p>
      </aside>
    </div>
  </main>;
}

function Account({ setNotice, navigate }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!supabase) {
      setNotice("Connect your Supabase project first. Follow the setup guide in README.md.");
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setNotice("Enter your email address.");
      return;
    }

    if (mode === "reset") {
      setBusy(true);
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin,
      });
      setBusy(false);
      if (error) {
        setNotice(error.message);
      } else {
        setNotice("Password reset instructions have been sent if this email belongs to an account. Check your inbox and spam folder.");
        setMode("signin");
      }
      return;
    }

    if (password.length < 8) {
      setNotice("Your password must contain at least 8 characters.");
      return;
    }

    setBusy(true);
    let result;

    if (mode === "signup") {
      if (!name.trim()) {
        setBusy(false);
        setNotice("Enter your name to create an account.");
        return;
      }
      result = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: name.trim() },
          emailRedirectTo: window.location.origin,
        },
      });
    } else {
      result = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
    }

    setBusy(false);

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    if (mode === "signup" && !result.data.session) {
      setNotice("Your account has been created. Check your email and confirm your address, then return here to sign in.");
      setMode("signin");
      setPassword("");
      return;
    }

    setNotice(mode === "signup" ? "Your account is ready. Welcome to Nexora Studios." : "You are signed in. Welcome back.");
    navigate("portal");
  }

  const isReset = mode === "reset";

  return <main className="account-wrap">
    <form className="account-card" onSubmit={submit}>
      <div className="eyebrow">NEXORA CLIENT AREA</div>
      <h1>{isReset ? "Reset your password." : mode === "signin" ? "Welcome back." : "Create your account."}</h1>
      <p>{isReset ? "Enter the email address connected to your account. We'll send a secure reset link." : "Sign in to view your project enquiries and conversations. Your session is saved on this browser."}</p>

      {mode === "signup" && <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} required maxLength="120" placeholder="Full name" /></label>}
      <label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" /></label>

      {!isReset && <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength="8" autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="At least 8 characters" /></label>}

      <button className="button button-gold submit-button" disabled={busy}>
        {busy ? "Please wait..." : isReset ? "Send reset link" : mode === "signin" ? "Sign in" : "Create account"}
      </button>

      {mode === "signin" && <button type="button" className="switch-mode" onClick={() => setMode("reset")}>Forgot your password?</button>}
      <button type="button" className="switch-mode" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setPassword(""); }}>
        {mode === "signup" ? "Already registered? Sign in" : isReset ? "Back to sign in" : "New to Nexora? Create an account"}
      </button>
    </form>
  </main>;
}

function ResetPassword({ setNotice, navigate }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (password.length < 8) {
      setNotice("Your new password must contain at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setNotice("The two passwords do not match.");
      return;
    }

    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setNotice(error.message);
      return;
    }
    setNotice("Your password has been updated. You can now use it whenever you sign in.");
    navigate("portal");
  }

  return <main className="account-wrap">
    <form className="account-card" onSubmit={submit}>
      <div className="eyebrow">ACCOUNT SECURITY</div>
      <h1>Choose a new password.</h1>
      <p>Use at least 8 characters. Keep your password private and do not share it with anyone.</p>
      <label>New password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength="8" autoComplete="new-password" required /></label>
      <label>Confirm new password<input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength="8" autoComplete="new-password" required /></label>
      <button className="button button-gold submit-button" disabled={busy}>{busy ? "Updating..." : "Update password"}</button>
    </form>
  </main>;
}

function ClientPortal({ session }) {
  const [enquiries, setEnquiries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadEnquiries() {
    const { data, error } = await supabase.from("enquiries").select("id, service, details, status, created_at").eq("client_id", session.user.id).order("created_at", { ascending: false });
    if (error) setNotice(error.message);
    setEnquiries(data || []);
    setSelected(data?.[0] || null);
    setLoading(false);
  }
  useEffect(() => { if (supabase) loadEnquiries(); }, [session.user.id]);
  useEffect(() => {
    if (!selected || !supabase) { setMessages([]); return; }
    let active = true;
    const load = async () => {
      const { data } = await supabase.from("messages").select("id, sender_id, body, created_at").eq("enquiry_id", selected.id).order("created_at");
      if (active) setMessages(data || []);
    };
    load();
    const channel = supabase.channel(`messages-${selected.id}`).on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `enquiry_id=eq.${selected.id}` }, load).subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, [selected?.id]);
  async function sendMessage(e) {
    e.preventDefault();
    if (!draft.trim() || !selected) return;
    const body = draft.trim(); setDraft("");
    const { error } = await supabase.from("messages").insert({ enquiry_id: selected.id, sender_id: session.user.id, body });
    if (error) setNotice(error.message);
  }
  if (!hasSupabaseConfig) return <SetupMessage />;
  return <main className="page-main section-wrap"><div className="eyebrow">CLIENT PORTAL</div><h1 className="page-title">Your project<br /><em>conversation.</em></h1><p className="page-intro">View your enquiries and message the Nexora team.</p>{notice && <p className="inline-notice">{notice}</p>}<div className="portal-layout"><aside className="project-list"><h3><FolderKanban size={17}/> Your enquiries</h3>{loading ? <p>Loading...</p> : enquiries.length ? enquiries.map(item => <button key={item.id} className={selected?.id === item.id ? "project-item active" : "project-item"} onClick={() => setSelected(item)}><b>{item.service}</b><small>{new Date(item.created_at).toLocaleDateString()} · {item.status}</small></button>) : <p className="muted">No enquiries found yet. Submit the contact form to get started.</p>}</aside><section className="chat-panel">{selected ? <><div className="chat-head"><div><b>{selected.service}</b><small>Project conversation</small></div><span className="status-pill">{selected.status}</span></div><div className="messages">{messages.map(m => <div key={m.id} className={m.sender_id === session.user.id ? "message mine" : "message"}><p>{m.body}</p><small>{new Date(m.created_at).toLocaleString()}</small></div>)}</div><form className="chat-compose" onSubmit={sendMessage}><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message..." /><button aria-label="Send message"><Send size={18}/></button></form></> : <div className="empty-chat">Select an enquiry to see its conversation.</div>}</section></div></main>;
}

function AdminDashboard() {
  const [enquiries, setEnquiries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  async function load() {
    const { data, error } = await supabase.from("enquiries").select("id, client_id, name, email, service, budget, details, status, created_at").order("created_at", { ascending: false });
    if (error) setNotice(error.message);
    setEnquiries(data || []);
    setSelected(data?.[0] || null);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    let active = true;
    const fetchMessages = async () => {
      const { data } = await supabase.from("messages").select("id, sender_id, body, created_at").eq("enquiry_id", selected.id).order("created_at");
      if (active) setMessages(data || []);
    };
    fetchMessages();
    const channel = supabase.channel(`admin-messages-${selected.id}`).on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `enquiry_id=eq.${selected.id}` }, fetchMessages).subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, [selected?.id]);
  async function send(e) {
    e.preventDefault();
    if (!draft.trim() || !selected) return;
    const body = draft.trim(); setDraft("");
    const { error } = await supabase.from("messages").insert({ enquiry_id: selected.id, sender_id: (await supabase.auth.getUser()).data.user.id, body });
    if (error) setNotice(error.message);
  }
  async function updateStatus(status) {
    const { error } = await supabase.from("enquiries").update({ status }).eq("id", selected.id);
    if (error) setNotice(error.message);
    else { setSelected({ ...selected, status }); setEnquiries(items => items.map(i => i.id === selected.id ? { ...i, status } : i)); }
  }
  if (!hasSupabaseConfig) return <SetupMessage />;
  return <main className="page-main section-wrap"><div className="eyebrow">PRIVATE WORKSPACE</div><h1 className="page-title">Studio <em>dashboard.</em></h1><p className="page-intro">Review client enquiries and respond to project conversations.</p>{notice && <p className="inline-notice">{notice}</p>}<div className="admin-layout"><aside className="project-list"><h3><LayoutDashboard size={17}/> Enquiries ({enquiries.length})</h3>{loading ? <p>Loading...</p> : enquiries.map(item => <button key={item.id} className={selected?.id === item.id ? "project-item active" : "project-item"} onClick={() => setSelected(item)}><b>{item.name || item.email}</b><small>{item.service} · {new Date(item.created_at).toLocaleDateString()}</small></button>)}</aside><section className="admin-detail">{selected ? <><div className="client-details"><div><h3>{selected.name}</h3><p>{selected.email} · {selected.service}</p><p>{selected.details}</p>{selected.budget && <small>Budget: {selected.budget}</small>}</div><select value={selected.status} onChange={e => updateStatus(e.target.value)}><option value="new">New</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></div><div className="admin-chat"><div className="messages">{messages.map(m => <div className="message" key={m.id}><p>{m.body}</p><small>{new Date(m.created_at).toLocaleString()}</small></div>)}</div><form className="chat-compose" onSubmit={send}><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Reply to this client..." /><button aria-label="Send reply"><Send size={18}/></button></form></div></> : <div className="empty-chat">No enquiries yet.</div>}</section></div></main>;
}

function SetupMessage() {
  return <main className="page-main section-wrap"><div className="setup-card"><ShieldCheck size={30}/><h2>Connect your project workspace</h2><p>The public website is ready to preview. To enable account registration, stored enquiries, the client portal and real-time messaging, follow the Supabase setup instructions in README.md.</p></div></main>;
}

function Footer({ navigate }) {
  return <footer className="site-footer"><div className="section-wrap footer-top"><div><button className="brand footer-brand" onClick={() => navigate("home")}><span className="brand-mark">N</span><span>NEXORA <b>STUDIOS</b></span></button><p>Thoughtful websites for ideas moving forward.</p></div><div className="footer-links"><button onClick={() => navigate("services")}>Services</button><button onClick={() => navigate("work")}>Our approach</button><button onClick={() => navigate("contact")}>Contact</button></div><a href={"mailto:" + CONTACT.primaryEmail}>Get in touch <ArrowUpRight size={15}/></a></div><div className="section-wrap footer-bottom"><span>© {new Date().getFullYear()} Nexora Studios. All rights reserved.</span><span>Designed with purpose.</span></div></footer>;
}

export default App;
