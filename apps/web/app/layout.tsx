import type { Metadata } from "next";
import { Geist_Mono, Figtree, Oxanium } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

const oxaniumHeading = Oxanium({subsets:['latin'],variable:'--font-oxanium'});

const figtree = Figtree({subsets:['latin'],variable:'--font-figtree'});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VES Studio",
  description:
    "Vertical Electrical Sounding processing, QC, 1D inversion and reporting.",
};

// Applies the theme before first paint to avoid a flash: an explicit saved choice wins, otherwise follow the system.
const themeScript = `try{var t=localStorage.getItem("ves-theme");if(t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full", "antialiased", geistMono.variable, "font-sans", figtree.variable, oxaniumHeading.variable)}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
