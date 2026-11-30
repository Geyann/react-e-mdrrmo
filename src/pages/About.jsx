"use client";
import { useEffect, useState } from "react";
import { supabase } from "../createClient"; // adjust path if needed
import Gian from "../Images/Gian.jpg";
import joris from "../Images/Joris.webp";
import Jerame from "../Images/jerame.jpg";
import {
  Activity,
  Ambulance,
  Archive,
  Bell,
  BookOpen,
  Building2,
  Check,
  ClipboardCheck,
  Clock3,
  ExternalLink,
  FileText,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Siren,
  TriangleAlert,
  Truck,
  UserCheck,
  UserRound,
} from "lucide-react";

import hotImg from "../Images/hotline-h1.png";
import logoImg from "../Images/logoImg.webp";

const GRADIENT_CLASS =
  "bg-gradient-to-r from-blue-600 via-blue-600 to-purple-600";

// Fallback values (used when table is empty or fetch fails)
const FALLBACK = {
  organization_name:
    "Municipal Disaster Risk Reduction and Management Office (MDRRMO), Naic, Cavite",
  short_name: "MDRRMO Naic",
  address: "Antero Soriano Highway",
  barangay: "",
  municipality: "Naic",
  province: "Cavite",
  postal_code: "4110",
  hotline: "0917 812 8187",
  alternate_hotline: "",
  email: "naicmdrrmo768@gmail.com",
  facebook_url: "",
  google_maps_url:
    "https://www.google.com/maps/place/Naic+OMDRRMO/@14.3223974,120.7692561,17z/data=!3m1!4b1!4m6!3m5!1s0x3396295b46854c2b:0xa77ec6df7a6c2793!8m2!3d14.3223922!4d120.771831!16s%2Fg%2F11vlz6vvp5?entry=ttu",
  office_hours: "Monday – Friday, 8:00 AM – 5:00 PM",
  command_center_notes:
    "Contact the command center for emergency coordination, response assistance, and official incident information.",
  research_personnel: [
    {
      name: "Dr. Michelle C. Tanega",
      position: "Technical Adviser",
      organization: "Cavite State University – Naic Campus",
    },
    {
      name: "Ms. Dezza Anne A. Peregrina",
      position: "Technical Critic",
      organization: "Cavite State University – Naic Campus",
    },
    {
      name: "Ms. Arvel O. Himor",
      position: "Unit Research Coordinator",
      organization: "Cavite State University – Naic Campus",
    },
    {
      name: "Prof. Armina B. Pugay",
      position: "Campus Administrator",
      organization: "Cavite State University – Naic Campus",
    },
    {
      name: "Mr. Augusto A. Gonzales",
      position: "Client Representative",
      organization: "MDRRMO Naic",
    },
  ],
};

/* ══════════════════════════════════════════════════════════════════
   SYSTEM IDENTITY
   ══════════════════════════════════════════════════════════════════ */
const SYSTEM = {
  name: "SafeResponse",
  year: "2025–2026",
};

/* ══════════════════════════════════════════════════════════════════
   DEVELOPERS (static – images are local)
   ══════════════════════════════════════════════════════════════════ */
const DEVELOPERS = [
  {
    name: "Joris Y. Fabi",
    role: "Researcher / Documentation",
    program: "Bachelor of Science in Information Technology",
    institution: "Cavite State University – Naic Campus",
    ProfileImage: joris,
  },
  {
    name: "Jerame L. Labid",
    role: "Researcher / Lead Documentation",
    program: "Bachelor of Science in Information Technology",
    institution: "Cavite State University – Naic Campus",
    ProfileImage: Jerame,
  },
  {
    name: "Gian Carlo F. Lintag",
    role: "Researcher / Lead Programmer",
    program: "Bachelor of Science in Information Technology",
    institution: "Cavite State University – Naic Campus",
    ProfileImage: Gian,
  },
];

/* ══════════════════════════════════════════════════════════════════
   MISSION / VISION / VALUES
   ══════════════════════════════════════════════════════════════════ */
const MISSION =
  "To provide the Naic MDRRMO with a centralized digital platform that supports organized incident reporting, emergency dispatch, hazard monitoring, digital patient documentation, and coordinated disaster response.";

const VISION =
  "A safer and more resilient Municipality of Naic through informed, coordinated, and technology-supported disaster risk reduction and emergency management.";

const CORE_VALUES = [
  {
    title: "Service",
    description:
      "Prioritize public safety and timely assistance to the community.",
  },
  {
    title: "Integrity",
    description:
      "Handle reports, patient data, and operational records responsibly.",
  },
  {
    title: "Coordination",
    description:
      "Support clear communication among residents, staff, and administrators.",
  },
  {
    title: "Preparedness",
    description:
      "Enable proactive hazard awareness and structured emergency readiness.",
  },
  {
    title: "Accountability",
    description:
      "Maintain transparent digital records for review, monitoring, and continuous improvement.",
  },
];

/* ══════════════════════════════════════════════════════════════════
   FEATURES
   ══════════════════════════════════════════════════════════════════ */
const FEATURES = [
  {
    name: "Incident Reporting",
    description:
      "Residents can submit emergency incident reports with details needed for MDRRMO response coordination.",
    icon: Siren,
    category: "Reporting",
  },
  {
    name: "Hazard Reporting & Mapping",
    description:
      "Community members can report natural hazards with location data, supported by an interactive geo-referenced hazard map.",
    icon: TriangleAlert,
    category: "Hazards",
  },
  {
    name: "Ambulance & Vehicle Dispatch Support",
    description:
      "Supports emergency vehicle and ambulance-related request handling for coordinated response activities.",
    icon: Ambulance,
    category: "Dispatch",
  },
  {
    name: "Digital Patient / Check-Up Information",
    description:
      "Provides digital forms for outpatient check-up requests and related patient information handling.",
    icon: ClipboardCheck,
    category: "Health",
  },
  {
    name: "Appointment Booking",
    description:
      "Allows residents to request appointments and track related status updates within the platform.",
    icon: BookOpen,
    category: "Services",
  },
  {
    name: "Vehicle Borrowing Requests",
    description:
      "Supports structured vehicle request submission and staff review workflows.",
    icon: Truck,
    category: "Logistics",
  },
  {
    name: "Centralized Dashboard & Analytics",
    description:
      "Provides monitoring views and trend summaries to support operational awareness and decision-making.",
    icon: LayoutDashboard,
    category: "Analytics",
  },
  {
    name: "Notifications",
    description:
      "Informs users of relevant status changes and platform activities related to their submissions.",
    icon: Bell,
    category: "Communication",
  },
  {
    name: "User Access Levels & Security",
    description:
      "Applies authentication and role-based access control for residents, staff, and administrators.",
    icon: Lock,
    category: "Security",
  },
  {
    name: "Digital Records & History",
    description:
      "Stores submitted reports and request records for tracking, review, and operational continuity.",
    icon: Archive,
    category: "Records",
  },
];

/* ══════════════════════════════════════════════════════════════════
   WORKFLOW
   ══════════════════════════════════════════════════════════════════ */
const WORKFLOW = [
  {
    step: "01",
    title: "Report Submission",
    description:
      "A resident or staff member submits an incident, hazard, appointment, check-up, or vehicle-related request through the platform.",
    icon: FileText,
  },
  {
    step: "02",
    title: "Verification & Review",
    description:
      "MDRRMO staff or administrators review the submission, validate details, and determine the appropriate next action.",
    icon: UserCheck,
  },
  {
    step: "03",
    title: "Assessment & Coordination",
    description:
      "Operational teams assess priority, available resources, and response requirements based on the submitted information.",
    icon: Activity,
  },
  {
    step: "04",
    title: "Dispatch / Service Action",
    description:
      "Approved requests proceed to ambulance, vehicle, field response, or scheduled service handling as applicable.",
    icon: Ambulance,
  },
  {
    step: "05",
    title: "Status Updates",
    description:
      "Users receive notifications and can track request status as the report moves through processing stages.",
    icon: Bell,
  },
  {
    step: "06",
    title: "Completion & Records",
    description:
      "Resolved or completed cases are retained as digital records to support monitoring, reporting, and future reference.",
    icon: Archive,
  },
];

/* ══════════════════════════════════════════════════════════════════
   Helpers
   ══════════════════════════════════════════════════════════════════ */
function buildContactDetails(settings) {
  const s = { ...FALLBACK, ...settings };

  const addressHelper = [s.municipality, s.postal_code, s.province]
    .filter(Boolean)
    .join(", ");

  const contacts = [
    {
      label: "Emergency Hotline",
      value: s.hotline || FALLBACK.hotline,
      helper: s.short_name
        ? `${s.short_name} Command Center`
        : "MDRRMO Command Center",
      href: `tel:+63${(s.hotline || FALLBACK.hotline)
        .replace(/\D/g, "")
        .replace(/^0/, "")}`,
      icon: Phone,
      iconClass:
        "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
      valueClass: "text-rose-700 dark:text-rose-300",
    },
    {
      label: "Email Address",
      value: s.email || FALLBACK.email,
      helper: "For emergency coordination",
      href: `mailto:${s.email || FALLBACK.email}`,
      icon: Mail,
      iconClass:
        "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
      valueClass: "text-blue-700 dark:text-blue-300",
    },
    {
      label: "Command Center",
      value: s.address || FALLBACK.address,
      helper: addressHelper || "Naic, 4110 Cavite, Philippines",
      href: s.google_maps_url || FALLBACK.google_maps_url,
      icon: MapPin,
      iconClass:
        "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
      valueClass: "text-violet-700 dark:text-violet-300",
    },
  ];

  if (s.alternate_hotline?.trim()) {
    contacts.splice(1, 0, {
      label: "Alternate Hotline",
      value: s.alternate_hotline,
      helper: "Secondary contact number",
      href: `tel:+63${s.alternate_hotline
        .replace(/\D/g, "")
        .replace(/^0/, "")}`,
      icon: Phone,
      iconClass:
        "bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300",
      valueClass: "text-orange-700 dark:text-orange-300",
    });
  }

  return contacts;
}

/* ══════════════════════════════════════════════════════════════════
   UI ATOMS
   ══════════════════════════════════════════════════════════════════ */
function SectionBadge({ icon: Icon, children, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
    purple:
      "bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300",
    emerald:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    amber:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  };

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-[0.16em] ${
        tones[tone] || tones.blue
      }`}
    >
      {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
      {children}
    </div>
  );
}

function SectionHeading({ badge, badgeIcon, tone, title, subtitle }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <div className="flex justify-center">
        <SectionBadge icon={badgeIcon} tone={tone}>
          {badge}
        </SectionBadge>
      </div>
      <h2 className="mt-5 text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

function ContactCard({ contact }) {
  const Icon = contact.icon;
  const external = contact.href?.startsWith("http");

  return (
    <a
      href={contact.href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-800"
    >
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-xl transition group-hover:scale-105 ${contact.iconClass}`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="mt-5 text-[10px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
        {contact.label}
      </p>
      <p
        className={`mt-1 break-words text-base font-black leading-6 ${contact.valueClass}`}
      >
        {contact.value}
      </p>
      <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
        {contact.helper}
      </p>
      <span className="mt-auto pt-5 text-xs font-bold text-slate-600 transition group-hover:translate-x-1 group-hover:text-blue-700 dark:text-slate-300 dark:group-hover:text-blue-300">
        {external ? "Open location" : "Contact now"}
        <ExternalLink
          className="ml-1 inline h-3.5 w-3.5"
          aria-hidden="true"
        />
      </span>
    </a>
  );
}

/* ══════════════════════════════════════════════════════════════════
   PAGE
   ══════════════════════════════════════════════════════════════════ */
export default function About() {
  const [settings, setSettings] = useState(FALLBACK);
  const [loadingSettings, setLoadingSettings] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const { data, error } = await supabase
          .from("mdrrmo_settings")
          .select("*")
          .order("id", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (error) throw error;

        if (!cancelled && data) {
          setSettings({ ...FALLBACK, ...data });
        }
      } catch (err) {
        console.error("Failed to load MDRRMO settings:", err);
      } finally {
        if (!cancelled) setLoadingSettings(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const contactDetails = buildContactDetails(settings);
  const commandNotes =
    settings.command_center_notes || FALLBACK.command_center_notes;
  const displayName = settings.short_name || "MDRRMO Naic";

  // Dynamic research personnel (falls back to default list)
  const researchPersonnel =
    Array.isArray(settings.research_personnel) &&
    settings.research_personnel.length > 0
      ? settings.research_personnel
      : FALLBACK.research_personnel;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 font-sans text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-10 lg:px-8">
      {/* 1. SYSTEM HERO */}
      <section
        className={`${GRADIENT_CLASS} relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] px-5 py-8 shadow-2xl shadow-blue-950/20 sm:px-8 sm:py-10 lg:px-12`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-20 h-72 w-72 rounded-full bg-indigo-950/20 blur-3xl"
        />

        <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="text-center lg:text-left">
            <div className="mx-auto mt-6 flex w-fit items-center justify-center rounded-3xl border border-white/20 bg-white p-3 shadow-xl ring-1 ring-white/30 lg:mx-0">
              <img
                src={logoImg}
                alt="SafeResponse / MDRRMO logo"
                className="h-20 w-32 object-contain sm:h-30 sm:w-40"
              />
            </div>

            <h1 className="mt-2 text-2xl font-black leading-tight text-white sm:text-3xl lg:text-4xl">
              SafeResponse
            </h1>
            <p className="mx-auto mt-4 max-w-3xl text-sm leading-7 text-blue-50/90 sm:text-base lg:mx-0">
              A centralized incident reporting and ambulance dispatch platform
              for disaster and medical emergencies.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {[
              {
                label: "Target Organization",
                value: displayName,
                icon: Building2,
              },
              {
                label: "Institution",
                value: "CvSU – Naic Campus",
                icon: BookOpen,
              },
              {
                label: "Program",
                value: "BS Information Technology",
                icon: Layers,
              },
              {
                label: "Development Year",
                value: SYSTEM.year,
                icon: Clock3,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                    <Icon className="h-5 w-5 text-white" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-blue-100/80">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-sm font-black text-white">
                      {item.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-5 max-w-7xl space-y-8 sm:-mt-7">
        {/* MAIN WHITE CARD STACK */}
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30">
          <div className={`h-1.5 ${GRADIENT_CLASS}`} aria-hidden="true" />

          {/* MISSION VISION VALUES */}
          <section className="border-t border-slate-200 bg-slate-50 px-5 py-10 sm:px-8 sm:py-12 lg:px-12 dark:border-slate-800 dark:bg-slate-950/40">
            <SectionHeading
              badge="Mission, Vision & Values"
              badgeIcon={HeartHandshake}
              tone="emerald"
              title="Guiding principles of SafeResponse"
            />
            <div className="mt-8 grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
                  Mission
                </p>
                <p className="mt-2 text-sm font-semibold leading-7 text-slate-700 dark:text-slate-200">
                  {MISSION}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-violet-600 dark:text-violet-400">
                  Vision
                </p>
                <p className="mt-2 text-sm font-semibold leading-7 text-slate-700 dark:text-slate-200">
                  {VISION}
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {CORE_VALUES.map((value) => (
                <div
                  key={value.title}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
                >
                  <p className="text-sm font-black text-slate-800 dark:text-white">
                    {value.title}
                  </p>
                  <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">
                    {value.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* FEATURES */}
          <section className="border-t border-slate-200 px-5 py-10 sm:px-8 sm:py-12 lg:px-12 dark:border-slate-800">
            <SectionHeading
              badge="Key Features"
              badgeIcon={Layers}
              title="What SafeResponse provides"
              subtitle="Feature set based on the implemented platform and approved project scope."
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.name}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700">
                        {feature.category}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-black text-slate-800 dark:text-white">
                      {feature.name}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          {/* HOW IT WORKS */}
          <section className="border-t border-slate-200 bg-slate-50 px-5 py-10 sm:px-8 sm:py-12 lg:px-12 dark:border-slate-800 dark:bg-slate-950/40">
            <SectionHeading
              badge="How It Works"
              badgeIcon={Activity}
              tone="amber"
              title="End-to-end request workflow"
              subtitle="From community submission to operational review and record keeping."
            />
            <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {WORKFLOW.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-2xl font-black text-slate-200 dark:text-slate-700">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-black text-slate-800 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* DEVELOPERS + RESEARCH PERSONNEL */}
          <section className="border-t border-slate-200 bg-slate-50 px-5 py-10 sm:px-8 sm:py-12 lg:px-12 dark:border-slate-800 dark:bg-slate-950/40">
            <SectionHeading
              badge="Researchers & Personnel"
              badgeIcon={UserRound}
              title="Developers and research contributors"
            />

            {/* Developers (static with images) */}
            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {DEVELOPERS.map((dev) => (
                <article
                  key={dev.name}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex items-center">
                    <img
                      src={dev.ProfileImage}
                      alt={`${dev.name} avatar`}
                      className="h-24 w-20 rounded-2xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                    />
                  </div>
                  <h3 className="mt-4 text-base font-black text-slate-800 dark:text-white">
                    {dev.name}
                  </h3>
                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-blue-600 dark:text-blue-400">
                    {dev.role}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {dev.program}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {dev.institution}
                  </p>
                </article>
              ))}
            </div>

            {/* Research Personnel (dynamic from database) */}
            <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {researchPersonnel.map((person) => (
                <div
                  key={person.name}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
                >
                  <p className="text-sm font-black text-slate-800 dark:text-white">
                    {person.name}
                  </p>
                  <p className="mt-1 text-xs font-bold text-blue-600 dark:text-blue-400">
                    {person.position}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {person.organization}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* EMERGENCY CONTACT (dynamic) */}
        <section
          aria-labelledby="emergency-contact-title"
          className="relative overflow-hidden rounded-[2rem] bg-slate-950 p-5 text-white shadow-2xl shadow-red-950/20 sm:p-8 lg:p-10"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-red-500/15 blur-3xl"
          />
          <div className="relative">
            <div className="flex flex-col gap-6 border-b border-white/10 pb-7 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-red-400/20 bg-red-500/10">
                  <img
                    src={hotImg}
                    alt=""
                    className="h-10 w-10 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-red-300">
                      Emergency Information
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-500 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-white">
                      <Clock3 className="h-3 w-3" aria-hidden="true" />
                      24/7
                    </span>
                  </div>
                  <h2
                    id="emergency-contact-title"
                    className="mt-2 text-2xl font-black text-white sm:text-3xl"
                  >
                    {displayName} Command Center
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                    {commandNotes}
                  </p>
                </div>
              </div>
            </div>

            <div
              className={`mt-7 grid gap-4 ${
                contactDetails.length > 3
                  ? "md:grid-cols-2 lg:grid-cols-4"
                  : "md:grid-cols-3"
              }`}
            >
              {contactDetails.map((contact) => (
                <ContactCard key={contact.label} contact={contact} />
              ))}
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/10 p-4">
              <Siren
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-300"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-black text-amber-100">
                  For immediate life-threatening situations
                </p>
                <p className="mt-1 text-xs leading-6 text-amber-100/70">
                  Contact the {displayName} Command Center and follow
                  instructions from authorized emergency responders.
                </p>
              </div>
            </div>
          </div>
        </section>

        <footer className="px-2 text-center text-xs leading-6 text-slate-400 dark:text-slate-600">
          SafeResponse · {displayName}, {settings.province || "Cavite"}
        </footer>
      </div>
    </main>
  );
}