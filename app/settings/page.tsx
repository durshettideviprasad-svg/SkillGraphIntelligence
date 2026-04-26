"use client";

import { startTransition, useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { Edit3, Sparkles, Droplets, Cpu, ShieldCheck, Shield, DownloadCloud, History, AlertTriangle, ChevronRight, Bell, Key, Target, Trash2, LogOut, User, Mail, Briefcase } from "lucide-react";
import { useApi } from "@/lib/use-api";
import styles from "@/styles/settings.module.css";

const emptySettings = {
    settings: {
      physicsEngineEnabled: true,
      glowIntensity: 85,
      pathOpacity: 40,
      defaultZoom: "focused",
    voiceSignature: "Aura (Androgynous / Calm)",
    proactiveAdvice: "high",
    personalitySpectrum: 0.34,
    emailNotifications: true,
      pushNotifications: true,
      weeklyDigest: true,
      targetRole: "senior-ai-engineer",
      geminiApiKey: "",
      hasGeminiApiKey: false
    },
  profile: {
    name: "",
    email: "",
    role: "",
    tagline: "",
    rank: ""
  }
};

export default function SettingsPage() {
  const { data: session } = useSession();
  const settingsQuery = useApi("/api/settings", emptySettings, true);
  const rolesQuery = useApi<{ roles: Array<{ id: string; name: string }> }>("/api/roles", { roles: [] }, true);
  const userQuery = useApi<{ profile: { name: string; role: string; tagline: string; rank: string; email: string } }>("/api/user", { profile: { name: "User", role: "user", tagline: "Loading...", rank: "Signal Initiate", email: "" } }, true);
  const [settings, setSettings] = useState(emptySettings.settings);
  const [profile, setProfile] = useState({ name: "", email: "", tagline: "" });
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");

  useEffect(() => {
    if (settingsQuery.data.settings) {
      setSettings(settingsQuery.data.settings);
    }
  }, [settingsQuery.data.settings]);

  useEffect(() => {
    if (userQuery.data.profile) {
      setProfile({
        name: userQuery.data.profile.name || session?.user?.name || "",
        email: userQuery.data.profile.email || session?.user?.email || "",
        tagline: userQuery.data.profile.tagline || ""
      });
    }
  }, [userQuery.data.profile, session]);

  function saveSettings() {
    setSaving(true);
    startTransition(() => {
      void (async () => {
        try {
          const response = await fetch("/api/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ settings })
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error ?? "Failed to save settings");
          settingsQuery.setData(payload);
        } finally {
          setSaving(false);
        }
      })();
    });
  }

  function updateProfile() {
    setSaving(true);
    startTransition(() => {
      void (async () => {
        try {
          await fetch("/api/user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ 
              name: profile.name, 
              tagline: profile.tagline 
            })
          });
          userQuery.refresh();
        } finally {
          setSaving(false);
        }
      })();
    });
  }

  function exportData() {
    window.open("/api/user?export=true", "_blank");
  }

  const tabs = [
    { id: "profile", label: "Profile", icon: User },
    { id: "preferences", label: "Preferences", icon: Sparkles },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "career", label: "Career Goals", icon: Target },
    { id: "api", label: "API Keys", icon: Key },
    { id: "privacy", label: "Data & Privacy", icon: Shield },
  ];
  const roleOptions = rolesQuery.data.roles?.length
    ? rolesQuery.data.roles
    : [
        { id: "senior-ai-engineer", name: "Senior AI Engineer" },
        { id: "machine-learning-engineer", name: "Machine Learning Engineer" },
        { id: "data-scientist", name: "Data Scientist" },
        { id: "cloud-architect", name: "Cloud Architect" },
        { id: "product-engineer", name: "Product Engineer" }
      ];

  return (
    <AppShell activeSection="Growth" searchPlaceholder="Search settings...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>Settings</span>
            <h1>Manage your account and preferences</h1>
          </div>
        </section>

        <div style={{ display: 'flex', gap: '24px', marginTop: '24px' }}>
          <div style={{ width: '240px', flexShrink: 0 }}>
            <GlassCard className={styles.profileCard} style={{ padding: '12px' }}>
              <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {tabs.map(tab => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '12px 16px',
                        borderRadius: '8px',
                        border: 'none',
                        background: activeTab === tab.id ? '#3730a3' : 'transparent',
                        color: activeTab === tab.id ? 'white' : '#9ca3af',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '14px',
                        transition: 'all 0.2s'
                      }}
                    >
                      <Icon size={18} />
                      {tab.label}
                    </button>
                  );
                })}
                <button
                  onClick={() => signOut({ callbackUrl: "/auth/signin" })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'transparent',
                    color: '#ef4444',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '14px',
                    marginTop: '8px'
                  }}
                >
                  <LogOut size={18} />
                  Sign Out
                </button>
              </nav>
            </GlassCard>
          </div>

          <div style={{ flex: 1 }}>
            {activeTab === "profile" && (
              <GlassCard title="Profile Information" accent="blue">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{
                      width: '80px',
                      height: '80px',
                      borderRadius: '50%',
                      background: '#6366f1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '32px',
                      fontWeight: 'bold',
                      color: 'white'
                    }}>
                      {profile.name?.[0]?.toUpperCase() || "U"}
                    </div>
                    <div>
                      <button style={{
                        padding: '8px 16px',
                        borderRadius: '6px',
                        border: '1px solid #374151',
                        background: '#1f2937',
                        color: 'white',
                        cursor: 'pointer'
                      }}>
                        Change Avatar
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', color: '#9ca3af', fontSize: '13px', marginBottom: '6px' }}>
                        <User size={14} style={{ marginRight: '6px' }} /> Full Name
                      </label>
                      <input
                        type="text"
                        value={profile.name}
                        onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid #374151',
                          background: '#111827',
                          color: 'white',
                          fontSize: '14px'
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', color: '#9ca3af', fontSize: '13px', marginBottom: '6px' }}>
                        <Mail size={14} style={{ marginRight: '6px' }} /> Email
                      </label>
                      <input
                        type="email"
                        value={profile.email}
                        disabled
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid #374151',
                          background: '#1f2937',
                          color: '#6b7280',
                          fontSize: '14px'
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', color: '#9ca3af', fontSize: '13px', marginBottom: '6px' }}>
                      <Briefcase size={14} style={{ marginRight: '6px' }} /> Professional Tagline
                    </label>
                    <input
                      type="text"
                      value={profile.tagline}
                      onChange={(e) => setProfile({ ...profile, tagline: e.target.value })}
                      placeholder="e.g., Full-stack Developer | AI Enthusiast"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #374151',
                        background: '#111827',
                        color: 'white',
                        fontSize: '14px'
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '12px' }}>
                    <button
                      onClick={updateProfile}
                      disabled={saving}
                      style={{
                        padding: '10px 24px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#6366f1',
                        color: 'white',
                        fontWeight: '500',
                        cursor: saving ? 'not-allowed' : 'pointer',
                        opacity: saving ? 0.7 : 1
                      }}
                    >
                      {saving ? "Saving..." : "Save Profile"}
                    </button>
                  </div>
                </div>
              </GlassCard>
            )}

            {activeTab === "preferences" && (
              <GlassCard title="Visual Preferences" accent="purple">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div className={styles.controlRow}>
                    <div className={styles.controlLabel}>
                      <strong>Physics Engine</strong>
                      <span>Enable real-time node attraction</span>
                    </div>
                    <label className={styles.switch}>
                      <input
                        type="checkbox"
                        checked={settings.physicsEngineEnabled}
                        onChange={(e) => setSettings({ ...settings, physicsEngineEnabled: e.target.checked })}
                      />
                      <span className={styles.sliderRound}></span>
                    </label>
                  </div>

                  <div className={styles.rangeControl}>
                    <div className={styles.rangeHeader}>
                      <span>Node Glow Intensity</span>
                      <strong>{settings.glowIntensity}%</strong>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="100"
                      value={settings.glowIntensity}
                      onChange={(e) => setSettings({ ...settings, glowIntensity: Number(e.target.value) })}
                      className={styles.styledRange}
                    />
                  </div>

                  <div className={styles.rangeControl}>
                    <div className={styles.rangeHeader}>
                      <span>Neural Path Opacity</span>
                      <strong>{settings.pathOpacity}%</strong>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={settings.pathOpacity}
                      onChange={(e) => setSettings({ ...settings, pathOpacity: Number(e.target.value) })}
                      className={styles.styledRange}
                    />
                  </div>

                  <div className={styles.zoomSection}>
                    <span>DEFAULT ZOOM LEVEL</span>
                    <div className={styles.zoomChips}>
                      {["macro", "focused", "micro"].map((z) => (
                        <button
                          key={z}
                          className={`${styles.zoomChip} ${settings.defaultZoom === z ? styles.activeZoom : ""}`}
                          onClick={() => setSettings({ ...settings, defaultZoom: z as any })}
                        >
                          {z.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button onClick={saveSettings} disabled={saving} className={styles.commitBtn}>
                    {saving ? "Saving..." : "Save Preferences"}
                  </button>
                </div>
              </GlassCard>
            )}

            {activeTab === "notifications" && (
              <GlassCard title="Notification Settings" accent="blue">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div className={styles.controlRow}>
                    <div className={styles.controlLabel}>
                      <strong>Email Notifications</strong>
                      <span>Receive updates about your learning progress</span>
                    </div>
                    <label className={styles.switch}>
                      <input
                        type="checkbox"
                        checked={settings.emailNotifications}
                        onChange={(e) => setSettings({ ...settings, emailNotifications: e.target.checked })}
                      />
                      <span className={styles.sliderRound}></span>
                    </label>
                  </div>

                  <div className={styles.controlRow}>
                    <div className={styles.controlLabel}>
                      <strong>Push Notifications</strong>
                      <span>Get real-time alerts for tasks and recommendations</span>
                    </div>
                    <label className={styles.switch}>
                      <input
                        type="checkbox"
                        checked={settings.pushNotifications}
                        onChange={(e) => setSettings({ ...settings, pushNotifications: e.target.checked })}
                      />
                      <span className={styles.sliderRound}></span>
                    </label>
                  </div>

                  <div className={styles.controlRow}>
                    <div className={styles.controlLabel}>
                      <strong>Weekly Digest</strong>
                      <span>Summary of your skill growth and new opportunities</span>
                    </div>
                    <label className={styles.switch}>
                      <input
                        type="checkbox"
                        checked={settings.weeklyDigest}
                        onChange={(e) => setSettings({ ...settings, weeklyDigest: e.target.checked })}
                      />
                      <span className={styles.sliderRound}></span>
                    </label>
                  </div>

                  <button onClick={saveSettings} disabled={saving} className={styles.commitBtn}>
                    {saving ? "Saving..." : "Save Notifications"}
                  </button>
                </div>
              </GlassCard>
            )}

            {activeTab === "career" && (
              <GlassCard title="Career Goals" accent="green">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div>
                    <label style={{ display: 'block', color: '#9ca3af', fontSize: '13px', marginBottom: '8px' }}>
                      <Target size={14} style={{ marginRight: '6px' }} /> Target Role
                    </label>
                    <select
                      value={settings.targetRole}
                      onChange={(e) => setSettings({ ...settings, targetRole: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderRadius: '8px',
                        border: '1px solid #374151',
                        background: '#111827',
                        color: 'white',
                        fontSize: '14px'
                      }}
                    >
                      <option value="senior-ai-engineer">Senior AI Engineer</option>
                      <option value="machine-learning-engineer">Machine Learning Engineer</option>
                      <option value="data-scientist">Data Scientist</option>
                      <option value="cloud-architect">Cloud Architect</option>
                      <option value="full-stack-developer">Full Stack Developer</option>
                      <option value="product-engineer">Product Engineer</option>
                    </select>
                    <p style={{ color: '#6b7280', fontSize: '13px', marginTop: '8px' }}>
                      Your target role determines the learning path recommendations and skill gap analysis.
                    </p>
                  </div>

                  <button onClick={saveSettings} disabled={saving} className={styles.commitBtn}>
                    {saving ? "Saving..." : "Save Career Goal"}
                  </button>
                </div>
              </GlassCard>
            )}

            {activeTab === "api" && (
              <GlassCard title="API Configuration" accent="yellow">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div>
                    <label style={{ display: 'block', color: '#9ca3af', fontSize: '13px', marginBottom: '8px' }}>
                      <Key size={14} style={{ marginRight: '6px' }} /> Gemini API Key
                    </label>
                    <input
                      type="password"
                      value={settings.geminiApiKey || ""}
                      onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
                      placeholder="Enter your Gemini API key for AI mentor"
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderRadius: '8px',
                        border: '1px solid #374151',
                        background: '#111827',
                        color: 'white',
                        fontSize: '14px'
                      }}
                    />
                    <p style={{ color: '#6b7280', fontSize: '12px', marginTop: '8px' }}>
                      Get your API key from{" "}
                      <a href="https://ai.google.dev/" target="_blank" rel="noopener" style={{ color: '#6366f1' }}>
                        Google AI Studio
                      </a>
                    </p>
                  </div>

                  <div style={{ 
                    padding: '16px', 
                    background: '#1f2937', 
                    borderRadius: '8px',
                    border: '1px solid #374151'
                  }}>
                    <h4 style={{ margin: '0 0 8px', color: '#f59e0b' }}>AI Mentor Status</h4>
                    <p style={{ color: '#9ca3af', fontSize: '13px', margin: 0 }}>
                      {settings.hasGeminiApiKey || settings.geminiApiKey
                        ? "✓ API key configured - AI Mentor is active"
                        : "⚠ No API key - Using fallback responses"}
                    </p>
                  </div>

                  <button onClick={saveSettings} disabled={saving} className={styles.commitBtn}>
                    {saving ? "Saving..." : "Save API Key"}
                  </button>
                </div>
              </GlassCard>
            )}

            {activeTab === "privacy" && (
              <GlassCard title="Data & Privacy" accent="red">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '12px',
                    padding: '16px',
                    background: '#1f2937',
                    borderRadius: '8px'
                  }}>
                    <div style={{ 
                      width: '12px', 
                      height: '12px', 
                      borderRadius: '50%', 
                      background: '#10b981' 
                    }} />
                    <div>
                      <strong>Data Storage</strong>
                      <p style={{ color: '#9ca3af', fontSize: '13px', margin: '4px 0 0' }}>
                        Your data is stored in Neo4j graph database
                      </p>
                    </div>
                  </div>

                  <div className={styles.privacyActionList}>
                    <button className={styles.actionRowBtn} onClick={exportData}>
                      <DownloadCloud size={16} />
                      Export Knowledge Graph (.json)
                      <ChevronRight size={14} className={styles.actionArrow} />
                    </button>
                    <button className={styles.actionRowBtn}>
                      <History size={16} />
                      Learning History
                      <ChevronRight size={14} className={styles.actionArrow} />
                    </button>
                  </div>

                  <div className={styles.dangerZone}>
                    <div className={styles.dangerLabel}>
                      <AlertTriangle size={14} /> Danger Zone
                    </div>
                    <button 
                      className={styles.dangerBtn}
                      onClick={() => {
                        if (confirm("Are you sure you want to delete all your data? This cannot be undone.")) {
                          alert("Data deletion would be implemented here");
                        }
                      }}
                    >
                      <Trash2 size={14} style={{ marginRight: '8px' }} />
                      Delete All Data
                    </button>
                  </div>
                </div>
              </GlassCard>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
