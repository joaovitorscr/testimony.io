import { EB_Garamond, Geist, IBM_Plex_Mono } from "next/font/google"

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
const serif = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin"],
  weight: "400",
  display: "optional",
})

export default function TestimonialLayout({ children }: LayoutProps<"/t">) {
  return (
    <html lang="en">
      <body
        className={`${geist.variable} ${mono.variable} ${serif.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  )
}
