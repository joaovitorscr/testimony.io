import { Geist, IBM_Plex_Mono } from "next/font/google"

import "@/styles/globals.css"

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "optional",
})
const mono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: "500",
  display: "optional",
})

export default function WallLayout({ children }: LayoutProps<"/wall">) {
  return (
    <html lang="en">
      <body className={`${geist.variable} ${mono.variable} antialiased`}>
        {children}
      </body>
    </html>
  )
}
