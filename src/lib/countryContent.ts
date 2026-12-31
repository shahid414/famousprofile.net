export interface CountryContent {
  intro: string[];
  featuredSlugs: string[];
}

export const countryContent: Record<string, CountryContent> = {
  uruguay: {
    intro: [
      "Uruguay has produced internationally known footballers, actors, writers, musicians and political leaders. This page brings together the Uruguayan personalities documented on ProfileBook, with each profile covering biography, birthplace, career highlights, awards and frequently asked questions.",
      "The list below is grouped by profession so readers can move quickly from footballers such as Luis Suárez and Edinson Cavani to cultural figures such as Natalia Oreiro, Eduardo Galeano and Mario Benedetti. Ages and birthdays are calculated from the birth dates recorded in each profile; deceased personalities are shown with their birth and death years.",
    ],
    featuredSlugs: ["luis-suarez", "natalia-oreiro", "jose-mujica", "eduardo-galeano"],
  },
};

export function getCountryContent(slug: string): CountryContent | undefined {
  return countryContent[slug];
}
