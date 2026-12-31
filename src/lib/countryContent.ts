export interface ExternalLink {
  label: string;
  href: string;
  description: string;
}

export interface CountryContent {
  intro: string[];
  featuredSlugs: string[];
  externalLinks?: ExternalLink[];
}

export const countryContent: Record<string, CountryContent> = {
  uruguay: {
    intro: [
      "Uruguay has produced internationally known footballers, actors, writers, musicians and political leaders. This page brings together the Uruguayan personalities documented on ProfileBook, with each profile covering biography, birthplace, career highlights, awards and frequently asked questions.",
      "The list below is grouped by profession so readers can move quickly from footballers such as Luis Suárez and Edinson Cavani to cultural figures such as Natalia Oreiro, Eduardo Galeano and Mario Benedetti. Ages and birthdays are calculated from the birth dates recorded in each profile; deceased personalities are shown with their birth and death years.",
    ],
    featuredSlugs: ["luis-suarez", "natalia-oreiro", "jose-mujica", "eduardo-galeano"],
    externalLinks: [
      {
        label: "Uruguayans — Wikipedia",
        href: "https://en.wikipedia.org/wiki/Uruguayans",
        description:
          "Background on the Uruguayan people, with a link to Wikipedia's List of Uruguayans in its See also section.",
      },
      {
        label: "Uruguay — Encyclopaedia Britannica",
        href: "https://www.britannica.com/place/Uruguay",
        description:
          "Britannica's country article covering Uruguay's geography, history, people and culture.",
      },
      {
        label: "Uruguay — Official Country Website",
        href: "https://www.uruguay.uy/en",
        description: "The official Uruguay country website (Uruguay Marca) in English.",
      },
      {
        label: "Uruguay Natural — Ministry of Tourism",
        href: "https://uruguaynatural.com/en/",
        description:
          "The official tourism portal of Uruguay's Ministry of Tourism, in English.",
      },
      {
        label: "GUB.UY — Official Government Portal",
        href: "https://www.gub.uy",
        description: "The official portal of the Oriental Republic of Uruguay (in Spanish).",
      },
    ],
  },
};

export function getCountryContent(slug: string): CountryContent | undefined {
  return countryContent[slug];
}
