import React from "react";
import {
  HOMEPAGE_FAQS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";

export function JsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        alternateName: ["Meetomania", "Meet-O-Mania Studio"],
        description: SITE_DESCRIPTION,
        inLanguage: "en-US",
        creator: {
          "@type": "Person",
          name: "Rajesh Biswas",
          alternateName: "@rajeshbiswas0510",
          email: "mailto:rajeshbiswas0510@gmail.com",
          url: "https://github.com/Rajesh-Biswas369",
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#app`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web Browser",
        browserRequirements: "Requires JavaScript and WebRTC support",
        description: SITE_DESCRIPTION,
        author: {
          "@type": "Person",
          name: "Rajesh Biswas",
          alternateName: "@rajeshbiswas0510",
        },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [
          "WebRTC peer-to-peer study video rooms",
          "Google-Docs-style collaborative whiteboard with PNG and PDF export",
          "Meet Master AI multimodal study tutor with KaTeX math streaming",
          "Synced Pomodoro and custom countdown timers with shared study goals",
          "Permanent 6-character MM ID live study invitations",
          "Multiplayer browser break games",
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        mainEntity: HOMEPAGE_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
