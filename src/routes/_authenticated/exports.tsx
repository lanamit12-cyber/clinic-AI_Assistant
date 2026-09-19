import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getExports } from "@/lib/clinic.functions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, FileSpreadsheet, Clock } from "lucide-react";

export const Route = createFileRoute("/_authenticated/exports")({
  head: () => ({
    meta: [
      { title: "Appointment Exports — Clinic Assistant" },
      { name: "description", content: "Download automatically generated daily Excel exports of all clinic appointments." },
      { property: "og:title", content: "Appointment Exports — Clinic Assistant" },
      { property: "og:description", content: "Download automatically generated daily Excel exports of all clinic appointments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ExportsPage,
});

function ExportsPage() {
  const { data: exports = [], isLoading } = useQuery({
    queryKey: ["exports"],
    queryFn: () => getExports(),
  });

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Appointment Exports</h1>
        <p className="mt-1 text-muted-foreground">
          An Excel file of all appointments is saved here automatically at the end of every day.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Daily export files
          </CardTitle>
          <CardDescription>Files are kept for download anytime. Each file is a snapshot of all appointments taken that evening.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading exports...</p>
          ) : exports.length === 0 ? (
            <div className="py-8 text-center">
              <Clock className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No exports yet. The first file will appear after tonight's automatic export.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {exports.map((file) => (
                <li key={file.name} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileSpreadsheet className="h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {file.createdAt ? new Date(file.createdAt).toLocaleString("en-IN") : ""}
                        {file.size > 0 ? ` · ${(file.size / 1024).toFixed(1)} KB` : ""}
                      </p>
                    </div>
                  </div>
                  {file.url && (
                    <Button asChild variant="outline" size="sm">
                      <a href={file.url} download={file.name}>
                        <Download className="mr-1.5 h-4 w-4" />
                        Download
                      </a>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
