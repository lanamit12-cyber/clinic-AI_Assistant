import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/export-appointments")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey = request.headers.get("apikey");
        if (!apikey || apikey !== process.env["SUPABASE_PUBLISHABLE_KEY"]) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { default: ExcelJS } = await import("exceljs");

          const { data: appointments, error } = await supabaseAdmin
            .from("appointments")
            .select("id, scheduled_at, status, notes, patients(full_name), doctors(full_name, specialty)")
            .order("scheduled_at", { ascending: false });
          if (error) throw new Error(error.message);

          const rows = (appointments ?? []).map((a) => ({
            Patient: (a.patients as { full_name?: string } | null)?.full_name ?? "Unknown",
            Doctor: (a.doctors as { full_name?: string } | null)?.full_name ?? "Unknown",
            Specialty: (a.doctors as { specialty?: string } | null)?.specialty ?? "",
            "Date & Time": new Date(a.scheduled_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
            Status: a.status,
            Attended: a.status === "completed" ? "Yes" : "No",
            Notes: a.notes ?? "",
          }));

          const workbook = new ExcelJS.Workbook();
          const sheet = workbook.addWorksheet("Appointments");
          const columnWidths = [25, 25, 20, 22, 12, 10, 40];
          sheet.columns = Object.keys(rows[0] ?? {
            Patient: "", Doctor: "", Specialty: "", "Date & Time": "", Status: "", Attended: "", Notes: "",
          }).map((header, index) => ({ header, key: header, width: columnWidths[index] ?? 20 }));
          rows.forEach((row) => sheet.addRow(row));
          const buffer = await workbook.xlsx.writeBuffer();

          const dateStr = new Date().toISOString().split("T")[0];
          const path = `appointments-${dateStr}.xlsx`;
          const { error: uploadError } = await supabaseAdmin.storage
            .from("appointment-exports")
            .upload(path, buffer, {
              contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              upsert: true,
            });
          if (uploadError) throw new Error(uploadError.message);

          return new Response(
            JSON.stringify({ success: true, path, rows: rows.length, date: dateStr }),
            { headers: { "Content-Type": "application/json" } },
          );
        } catch (err) {
          console.error("Scheduled export failed:", err);
          return new Response(
            JSON.stringify({ success: false, error: err instanceof Error ? err.message : "Export failed" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
