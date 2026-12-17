// lib/site-config.ts
// One place for everything the department may need to change.

export type Text = { en: string; hi: string };

export const SITE = {
  /** Change this date whenever site content changes (GIGW: "Last Updated On"). */
  lastUpdated: "2026-12-17",
  /** Set only when a real counter supplies the number. Hidden while null. */
  visitorCount: null as number | null,
  emblem: "/logos/logo-jharkhand.png",
  phone: "0651 - 2261000",
  phoneAlt: "0651 - 226856", // TODO: confirm, this has only 6 digits
  email: "chjharkhand@gmail.com",
  /** Add the official URLs; an empty entry is not shown. */
  social: { "X (Twitter)": "", Facebook: "", YouTube: "" } as Record<string, string>,
  mapSrc:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3682.7646367694975!2d85.35098097503145!3d23.34684278494125!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39f4e23bcb44e265%3A0x9c7f991c20a07efb!2sJharkhand%20Rural%20Health%20Mission%20Society%20(JRHMS)!5e0!3m2!1sen!2sin!4v1730810000000!5m2!1sen!2sin",
};

export type NavItem = { label: Text; href?: string; children?: { label: Text; href: string }[] };

export const NAV: NavItem[] = [
  { label: { en: "Home", hi: "मुख्य पृष्ठ" }, href: "/" },
  {
    label: { en: "About", hi: "परिचय" },
    children: [
      { label: { en: "About Us", hi: "हमारे बारे में" }, href: "/landing-page/about" },
      { label: { en: "Message from Mission Director", hi: "अभियान निदेशक का संदेश" }, href: "/landing-page/message-director" },
    ],
  },
  { label: { en: "Resources", hi: "संसाधन" }, href: "/landing-page/Resources/ShowResource" },
  { label: { en: "Gallery", hi: "चित्र दीर्घा" }, href: "/landing-page/gallery" },
  { label: { en: "Contact Us", hi: "संपर्क करें" }, href: "/landing-page/contact-us" },
  { label: { en: "Calculator", hi: "कैलकुलेटर" }, href: "/landing-page/calculator" },
];

export const LOGIN_ROLES = [
  { label: { en: "Administrator", hi: "प्रशासक" }, href: "/admin" },
  { label: { en: "State User", hi: "राज्य उपयोगकर्ता" }, href: "/state-user" },
  { label: { en: "District User", hi: "ज़िला उपयोगकर्ता" }, href: "/district-user" },
  { label: { en: "MTC User", hi: "एमटीसी उपयोगकर्ता" }, href: "/mtc-user" },
];

const info = (slug: string) => `/landing-page/info/${slug}`;

export const POLICY_LINKS = [
  { label: { en: "Website Policies", hi: "वेबसाइट नीतियाँ" }, href: info("website-policies") },
  { label: { en: "Privacy Policy", hi: "गोपनीयता नीति" }, href: info("privacy") },
  { label: { en: "Copyright Policy", hi: "कॉपीराइट नीति" }, href: info("copyright") },
  { label: { en: "Hyperlinking Policy", hi: "हाइपरलिंकिंग नीति" }, href: info("hyperlinking") },
  { label: { en: "Terms & Conditions", hi: "नियम एवं शर्तें" }, href: info("terms") },
  { label: { en: "Accessibility Statement", hi: "सुगम्यता विवरण" }, href: info("accessibility") },
];

export const HELP_LINKS = [
  { label: { en: "Screen Reader Access", hi: "स्क्रीन रीडर एक्सेस" }, href: info("screen-reader") },
  { label: { en: "Sitemap", hi: "साइटमैप" }, href: info("sitemap") },
  { label: { en: "Help", hi: "सहायता" }, href: info("help") },
  { label: { en: "Feedback", hi: "प्रतिक्रिया" }, href: info("feedback") },
];

export const RELATED_LINKS = [
  { label: { en: "National Portal of India", hi: "भारत का राष्ट्रीय पोर्टल" }, href: "https://www.india.gov.in" },
  { label: { en: "Government of Jharkhand", hi: "झारखण्ड सरकार" }, href: "https://www.jharkhand.gov.in" },
  { label: { en: "National Health Mission", hi: "राष्ट्रीय स्वास्थ्य मिशन" }, href: "https://nhm.gov.in" },
];
