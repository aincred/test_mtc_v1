import Link from "next/link";

const sections = [
  ["website-policies", "Website Policies"],
  ["privacy", "Privacy Policy"],
  ["copyright", "Copyright Policy"],
  ["hyperlinking", "Hyperlinking Policy"],
  ["terms", "Terms and Conditions"],
  ["accessibility", "Accessibility Statement"],
  ["help", "Help"],
  ["screen-reader", "Screen Reader Access"],
];

const pages = [
  ["Home", "/"],
  ["About Us", "/landing-page/about"],
  ["Message from Mission Director", "/landing-page/message-director"],
  ["Resources", "/landing-page/Resources/ShowResource"],
  ["Gallery", "/landing-page/gallery"],
  ["Calculator", "/landing-page/calculator"],
  ["Contact Us", "/landing-page/contact-us"],
];

export default function Policies() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">
      <h1 className="text-3xl font-bold text-blue-950">Policies and Help</h1>
      {sections.map(([id, title]) => (
        <section key={id} id={id} className="scroll-mt-6">
          <h2 className="text-xl font-semibold text-blue-950 mb-2">{title}</h2>
          <p>The approved text for this section will be published by the department.</p>
        </section>
      ))}
      <section id="sitemap">
        <h2 className="text-xl font-semibold text-blue-950 mb-2">Sitemap</h2>
        <ul className="list-disc pl-6">
          {pages.map(([name, href]) => (
            <li key={href}><Link href={href} className="underline text-blue-800">{name}</Link></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
