import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Download, ExternalLink, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const publishedPatientUrl = "https://clinic-buddy-aide.lovable.app/patient-app";

export function PatientPortalAccess({ compact = false }: { compact?: boolean }) {
  const [portalUrl, setPortalUrl] = useState(publishedPatientUrl);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    setPortalUrl(`${window.location.origin}/patient-app`);
    const onInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onInstall);
    return () => window.removeEventListener("beforeinstallprompt", onInstall);
  }, []);

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <QrCode className="h-5 w-5 text-primary" />
          GlowCare on your phone
        </CardTitle>
      </CardHeader>
      <CardContent className={compact ? "flex items-center gap-4" : "space-y-4 text-center"}>
        <div className="mx-auto w-fit rounded-md border border-border bg-card p-3">
          <QRCodeSVG value={portalUrl} size={compact ? 112 : 176} level="M" aria-label="QR code for the GlowCare patient app" />
        </div>
        <div className={compact ? "min-w-0 space-y-3" : "space-y-3"}>
          <p className="text-sm text-muted-foreground">
            Scan to open your private patient portal, book with Siya, and manage visits.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={portalUrl}><ExternalLink className="mr-2 h-4 w-4" />Open portal</a>
            </Button>
            {installPrompt && (
              <Button size="sm" onClick={install}>
                <Download className="mr-2 h-4 w-4" />Install app
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}