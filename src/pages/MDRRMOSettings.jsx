import { useEffect, useState } from "react";
import { supabase } from "../createClient"; // adjust path if needed
import {
  Save,
  Phone,
  Mail,
  MapPin,
  Building2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Users,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";

const DEFAULT_PERSONNEL = [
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
];

export default function MDRRMOSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [recordId, setRecordId] = useState(null);

  const [form, setForm] = useState({
    organization_name: "",
    short_name: "",
    address: "",
    barangay: "",
    municipality: "Naic",
    province: "Cavite",
    postal_code: "4110",
    hotline: "",
    alternate_hotline: "",
    email: "",
    facebook_url: "",
    google_maps_url: "",
    office_hours: "",
    command_center_notes: "",
  });

  const [personnel, setPersonnel] = useState(DEFAULT_PERSONNEL);

  // Load current settings
  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("mdrrmo_settings")
          .select("*")
          .order("id", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          setRecordId(data.id);
          setForm({
            organization_name: data.organization_name || "",
            short_name: data.short_name || "",
            address: data.address || "",
            barangay: data.barangay || "",
            municipality: data.municipality || "Naic",
            province: data.province || "Cavite",
            postal_code: data.postal_code || "4110",
            hotline: data.hotline || "",
            alternate_hotline: data.alternate_hotline || "",
            email: data.email || "",
            facebook_url: data.facebook_url || "",
            google_maps_url: data.google_maps_url || "",
            office_hours: data.office_hours || "",
            command_center_notes: data.command_center_notes || "",
          });

          // Load research personnel (fallback to default if null/empty)
          if (Array.isArray(data.research_personnel) && data.research_personnel.length > 0) {
            setPersonnel(data.research_personnel);
          } else {
            setPersonnel(DEFAULT_PERSONNEL);
          }
        }
      } catch (err) {
        console.error("Error loading settings:", err);
        setMessage({ type: "error", text: "Failed to load settings." });
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // ── Personnel helpers ──
  const handlePersonnelChange = (index, field, value) => {
    setPersonnel((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const addPersonnel = () => {
    setPersonnel((prev) => [
      ...prev,
      { name: "", position: "", organization: "" },
    ]);
  };

  const removePersonnel = (index) => {
    setPersonnel((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      // Clean empty personnel rows
      const cleanedPersonnel = personnel
        .map((p) => ({
          name: (p.name || "").trim(),
          position: (p.position || "").trim(),
          organization: (p.organization || "").trim(),
        }))
        .filter((p) => p.name); // keep only rows that have a name

      const payload = {
        ...form,
        research_personnel: cleanedPersonnel,
        updated_at: new Date().toISOString(),
      };

      let result;
      if (recordId) {
        result = await supabase
          .from("mdrrmo_settings")
          .update(payload)
          .eq("id", recordId)
          .select()
          .single();
      } else {
        result = await supabase
          .from("mdrrmo_settings")
          .insert([payload])
          .select()
          .single();
      }

      if (result.error) throw result.error;

      if (result.data) {
        setRecordId(result.data.id);
        if (Array.isArray(result.data.research_personnel)) {
          setPersonnel(result.data.research_personnel);
        }
      }

      setMessage({
        type: "success",
        text: "MDRRMO information and research personnel updated successfully. Changes will appear on public pages.",
      });
    } catch (err) {
      console.error(err);
      setMessage({
        type: "error",
        text: err.message || "Failed to save changes.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          MDRRMO Information Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Update the official contact details, address, hotline numbers, and research personnel that appear on the public pages.
        </p>
      </div>

      {/* Feedback Message */}
      {message && (
        <div
          className={`mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${
            message.type === "success"
              ? "border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* ── Organization Details ── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
              <Building2 className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Organization Details
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Full Organization Name
              </label>
              <input
                type="text"
                name="organization_name"
                value={form.organization_name}
                onChange={handleChange}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Short Name
              </label>
              <input
                type="text"
                name="short_name"
                value={form.short_name}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Office Hours
              </label>
              <input
                type="text"
                name="office_hours"
                value={form.office_hours}
                onChange={handleChange}
                placeholder="e.g. Monday – Friday, 8:00 AM – 5:00 PM"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* ── Address & Location ── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
              <MapPin className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Address & Location
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Street Address
              </label>
              <input
                type="text"
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="e.g. Antero Soriano Highway"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Barangay
              </label>
              <input
                type="text"
                name="barangay"
                value={form.barangay}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Municipality
              </label>
              <input
                type="text"
                name="municipality"
                value={form.municipality}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Province
              </label>
              <input
                type="text"
                name="province"
                value={form.province}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Postal Code
              </label>
              <input
                type="text"
                name="postal_code"
                value={form.postal_code}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Google Maps URL
              </label>
              <div className="relative">
                <input
                  type="url"
                  name="google_maps_url"
                  value={form.google_maps_url}
                  onChange={handleChange}
                  placeholder="https://maps.google.com/..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 pr-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                {form.google_maps_url && (
                  <a
                    href={form.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── Contact Information ── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
              <Phone className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Contact Information
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Primary Hotline
              </label>
              <input
                type="text"
                name="hotline"
                value={form.hotline}
                onChange={handleChange}
                placeholder="0917 812 8187"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Alternate Hotline
              </label>
              <input
                type="text"
                name="alternate_hotline"
                value={form.alternate_hotline}
                onChange={handleChange}
                placeholder="Optional"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="naicmdrrmo768@gmail.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Facebook Page URL
              </label>
              <input
                type="url"
                name="facebook_url"
                value={form.facebook_url}
                onChange={handleChange}
                placeholder="https://facebook.com/..."
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Command Center Notes
              </label>
              <textarea
                name="command_center_notes"
                value={form.command_center_notes}
                onChange={handleChange}
                rows={3}
                placeholder="Additional notes shown on the public emergency contact section..."
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* ── Research Personnel (NEW – editable) ── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Research Personnel
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  These appear on the About page under “Researchers & Personnel”
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={addPersonnel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Person
            </button>
          </div>

          <div className="space-y-4">
            {personnel.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
                No research personnel yet. Click “Add Person” to start.
              </p>
            )}

            {personnel.map((person, index) => (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                    <UserRound className="h-4 w-4" />
                    Person #{index + 1}
                  </div>
                  <button
                    type="button"
                    onClick={() => removePersonnel(index)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={person.name}
                      onChange={(e) =>
                        handlePersonnelChange(index, "name", e.target.value)
                      }
                      placeholder="e.g. Ms. Arvel O. Himor"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Position / Role
                    </label>
                    <input
                      type="text"
                      value={person.position}
                      onChange={(e) =>
                        handlePersonnelChange(index, "position", e.target.value)
                      }
                      placeholder="e.g. Unit Research Coordinator"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Organization
                    </label>
                    <input
                      type="text"
                      value={person.organization}
                      onChange={(e) =>
                        handlePersonnelChange(
                          index,
                          "organization",
                          e.target.value
                        )
                      }
                      placeholder="e.g. Cavite State University – Naic Campus"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Save Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}