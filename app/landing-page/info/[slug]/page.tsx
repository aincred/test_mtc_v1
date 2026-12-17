"use client";
// Policy and help pages linked from the footer.
// DRAFT TEXT: the department must review and approve it before going live.

import Link from "next/link";
import { useParams } from "next/navigation";
import { HELP_LINKS, NAV, POLICY_LINKS, SITE, type Text } from "@/lib/site-config";
import { useSite } from "@/lib/site-i18n";

const PAGES: Record<string, Text[]> = {
  "website-policies": [{ en: "These policies cover privacy, copyright, hyperlinking, terms of use and accessibility. Each is linked in the footer of this website.", hi: "इन नीतियों में गोपनीयता, कॉपीराइट, हाइपरलिंकिंग, उपयोग की शर्तें और सुगम्यता शामिल हैं। प्रत्येक का लिंक इस वेबसाइट के फ़ुटर में दिया गया है।" }],
  privacy: [
    { en: "This website does not collect personal information from public visitors unless they choose to provide it.", hi: "यह वेबसाइट सार्वजनिक आगंतुकों से कोई व्यक्तिगत जानकारी तब तक एकत्र नहीं करती जब तक वे स्वयं उसे न दें।" },
    { en: "Your language, text size and contrast choices are stored only in your own browser.", hi: "भाषा, अक्षर आकार और कंट्रास्ट की आपकी पसंद केवल आपके ब्राउज़र में सहेजी जाती है।" },
  ],
  copyright: [{ en: "Material on this website may be reproduced free of charge with permission from the department. It must be reproduced accurately and the source must be acknowledged. This does not cover third-party material.", hi: "इस वेबसाइट की सामग्री विभाग की अनुमति से निःशुल्क पुनः प्रस्तुत की जा सकती है। सामग्री सही रूप में प्रस्तुत हो और स्रोत का उल्लेख किया जाए। यह अनुमति तृतीय पक्ष की सामग्री पर लागू नहीं है।" }],
  hyperlinking: [{ en: "Links to other websites are provided for convenience. The department is not responsible for their content. You may link to this website, but its pages must not be loaded inside frames on another site.", hi: "अन्य वेबसाइटों के लिंक सुविधा के लिए दिए गए हैं। उनकी सामग्री के लिए विभाग उत्तरदायी नहीं है। आप इस वेबसाइट का लिंक दे सकते हैं, पर इसके पृष्ठ किसी अन्य साइट के फ़्रेम में नहीं दिखाए जाने चाहिए।" }],
  terms: [{ en: "Information on this website is for general guidance and is not a legal statement. In case of doubt, please confirm with the department. Disputes are subject to Indian law.", hi: "इस वेबसाइट की जानकारी सामान्य मार्गदर्शन के लिए है, यह कोई कानूनी कथन नहीं है। संदेह होने पर विभाग से पुष्टि करें। विवाद भारतीय कानून के अधीन होंगे।" }],
  accessibility: [{ en: "We aim to make this website usable by everyone, following GIGW 3.0 and WCAG 2.1 level AA. It offers a skip link, keyboard navigation, text resizing, high contrast and Hindi and English menus. A full accessibility audit is still pending, and some page content is available only in English.", hi: "हमारा लक्ष्य GIGW 3.0 और WCAG 2.1 स्तर AA के अनुसार इस वेबसाइट को सभी के लिए उपयोगी बनाना है। इसमें स्किप लिंक, कीबोर्ड नेविगेशन, अक्षर आकार बदलने, उच्च कंट्रास्ट तथा हिन्दी और अंग्रेज़ी मेनू की सुविधा है। पूर्ण सुगम्यता ऑडिट अभी शेष है और कुछ सामग्री केवल अंग्रेज़ी में उपलब्ध है।" }],
  "screen-reader": [{ en: "This website can be used with screen readers such as NVDA (free), JAWS, VoiceOver on Apple devices and TalkBack on Android.", hi: "इस वेबसाइट का उपयोग NVDA (निःशुल्क), JAWS, ऐपल उपकरणों पर VoiceOver और एंड्रॉइड पर TalkBack जैसे स्क्रीन रीडर से किया जा सकता है।" }],
  help: [{ en: "Use the buttons at the top to change text size, contrast and language. Press Tab to move between links, Enter to open one and Escape to close a menu.", hi: "अक्षर आकार, कंट्रास्ट और भाषा बदलने के लिए ऊपर दिए बटनों का उपयोग करें। लिंक के बीच जाने के लिए Tab, खोलने के लिए Enter और मेनू बंद करने के लिए Escape दबाएँ।" }],
  feedback: [{ en: `Send suggestions or report a problem by email to ${SITE.email} or by phone on ${SITE.phone}.`, hi: `सुझाव या समस्या ईमेल ${SITE.email} या फ़ोन ${SITE.phone} पर भेजें।` }],
  sitemap: [],
};

export default function InfoPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useSite();
  const all = [...POLICY_LINKS, ...HELP_LINKS];
  const title = all.find((l) => l.href.endsWith(`/${slug}`))?.label;
  const body = PAGES[slug];
  const map = [...NAV.flatMap((n) => n.children ?? [{ label: n.label, href: n.href! }]), ...all];

  if (!title || !body) {
    return <p className="p-10 text-center">{t({ en: "Page not found.", hi: "पृष्ठ नहीं मिला।" })}</p>;
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h2 className="mb-6 inline-block border-b-4 border-amber-500 pb-2 text-2xl font-extrabold">{t(title)}</h2>
      {body.map((p, i) => <p key={i} className="mb-4 leading-relaxed">{t(p)}</p>)}
      {slug === "sitemap" && (
        <ul className="list-disc space-y-2 pl-5">
          {map.map((l) => <li key={l.href}><Link href={l.href} className="underline">{t(l.label)}</Link></li>)}
        </ul>
      )}
    </article>
  );
}
