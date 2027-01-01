export interface ExternalLink {
  label: string;
  href: string;
  description: string;
}

export interface FieldSection {
  field: string;
  slugs: string[];
  text: string;
}

export interface CountryContent {
  intro: string[];
  featuredSlugs: string[];
  fieldSections?: FieldSection[];
  externalLinks?: ExternalLink[];
  aboutSubheading?: string;
  quickAnswers?: string[];
  topQuickAnswer?: { q: string; a: string };
  rankingNote?: string;
  faqs?: { q: string; a: string }[];
}

export const countryContent: Record<string, CountryContent> = {
  uruguay: {
    intro: [
      "Part of what makes Uruguay famous far beyond its size is the number of personalities it has produced in sport, film, music, literature and public life. This page brings together Uruguay celebrities and historical figures documented on ProfileBook, with each profile covering biography, birthplace, career highlights, awards and frequently asked questions.",
      "Football is a natural starting point: famous Uruguay soccer players such as Luis Suárez, Edinson Cavani, Diego Forlán and Federico Valverde sit alongside cultural figures such as Natalia Oreiro, Eduardo Galeano and Mario Benedetti. Ages and birthdays are calculated from the birth dates recorded in each profile; deceased personalities are shown with their birth and death years.",
    ],
    aboutSubheading: "Uruguay Famous Person Profiles by Profession",
    quickAnswers: [
      "Looking for a famous person in Uruguay? Start with the featured profiles in the ranked list above — Luis Suárez, Natalia Oreiro, José Mujica and Eduardo Galeano — then browse the full list by profession.",
    ],
    faqs: [
      {
        q: "Who is the most famous person in Uruguay?",
        a: "There is no single official answer, because it depends on the field. On this page Luis Suárez is listed first in ProfileBook's editorial selection, while Natalia Oreiro, José Mujica and Eduardo Galeano are also featured for their work in entertainment, politics and literature.",
      },
      {
        q: "Which footballers from Uruguay are listed on ProfileBook?",
        a: "The Uruguay football players famous for representing their country at the highest level who are listed here include Luis Suárez, Edinson Cavani, Diego Forlán, Federico Valverde, Darwin Núñez and Enzo Francescoli, among the 25 footballer profiles on this page.",
      },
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
  india: {
    intro: [
      "India has produced personalities who shaped world history, science, cinema, music, sport and business — from Mahatma Gandhi and B. R. Ambedkar to Srinivasa Ramanujan, Rabindranath Tagore, Sachin Tendulkar and Shah Rukh Khan. This page brings together 104 famous personalities of India documented on ProfileBook, each with biography, birthplace, career highlights, awards and frequently asked questions.",
      "The list mixes historical figures such as Jawaharlal Nehru, Rani Lakshmibai, C. V. Raman and A. P. J. Abdul Kalam with modern names from film, cricket and technology. Ages and birthdays are calculated from the birth dates recorded in each profile; deceased personalities are shown with their birth and death years.",
    ],
    aboutSubheading: "Famous Personalities of India by Profession",
    quickAnswers: [
      "Looking for a famous person from India? Start with the featured profiles in the ranked list above — Mahatma Gandhi, Sachin Tendulkar, Shah Rukh Khan and A. P. J. Abdul Kalam — then browse the full list by profession using the chips above the list.",
    ],
    topQuickAnswer: {
      q: "Who is the most famous person from India?",
      a: "There is no single official ranking, because fame depends on the field and the measure used. Mahatma Gandhi is the most widely known Indian in world history for leading India's nonviolent independence movement. Among living Indians, Sachin Tendulkar in cricket and Shah Rukh Khan in cinema are among the most recognised names worldwide, while Narendra Modi is India's prime minister. This page lists Gandhi first as an editorial selection, not as the result of a measured popularity contest.",
    },
    rankingNote:
      "This is an editorial list, not a measured popularity ranking. The first four profiles — Mahatma Gandhi, Sachin Tendulkar, Shah Rukh Khan and A. P. J. Abdul Kalam — are featured to represent history, sport, cinema and science. The remaining profiles follow in the order they are documented in ProfileBook's category files, so a lower number does not prove greater fame. Inclusion is based on documented notability and verified profile information. Visitor votes are saved on each visitor's own device only and do not change this order for anyone else.",
    faqs: [
      {
        q: "Who is the most famous person from India?",
        a: "There is no single official answer, because it depends on the field. Mahatma Gandhi is the most widely known Indian in world history, while Sachin Tendulkar in cricket, Shah Rukh Khan in cinema and A. P. J. Abdul Kalam in science are among the most recognised names in their fields. Gandhi is listed first in ProfileBook's editorial selection on this page.",
      },
      {
        q: "Who is the most famous living person from India?",
        a: "There is no official measure that settles this. Sachin Tendulkar is one of the most recognised living Indians in sport, Shah Rukh Khan is one of the most recognised in cinema, and Narendra Modi is widely known as India's prime minister since May 2014. The answer depends on whether fame is measured by sport, film, politics or another field.",
      },
      {
        q: "Who is the most famous Indian actor in the world?",
        a: "Shah Rukh Khan is among the most recognised Indian actors worldwide and is widely known as 'King Khan'. There is no single official global ranking of actors, so other names such as Amitabh Bachchan and Aamir Khan are also frequently cited depending on the audience and measure used.",
      },
      {
        q: "Who was the first Indian to win a Nobel Prize?",
        a: "Rabindranath Tagore was the first Indian to win a Nobel Prize. He received the Nobel Prize in Literature in 1913 for works including Gitanjali, and was also the first non-European Nobel laureate.",
      },
      {
        q: "How many international centuries did Sachin Tendulkar score?",
        a: "Sachin Tendulkar scored 100 international centuries. He is the only player to reach that total, alongside more than 34,000 international runs.",
      },
      {
        q: "Who is the prime minister of India?",
        a: "Narendra Modi is the prime minister of India. He has held the office since May 2014 and previously served as chief minister of Gujarat from 2001 to 2014.",
      },
      {
        q: "Who is the most famous Indian singer?",
        a: "Lata Mangeshkar is widely regarded as one of the most revered and influential vocalists in Indian music history. Her career spanned more than seven decades, and she received the Bharat Ratna, India's highest civilian honour, in 2001. As with other fields, there is no single official fame ranking.",
      },
      {
        q: "Which Indian scientists are listed on ProfileBook?",
        a: "Among the famous personalities of India listed here, the scientists include Srinivasa Ramanujan, C. V. Raman, Homi J. Bhabha, Vikram Sarabhai, Jagdish Chandra Bose, Satyendra Nath Bose, Kalpana Chawla and A. P. J. Abdul Kalam.",
      },
    ],
    featuredSlugs: ["mahatma-gandhi", "sachin-tendulkar", "shah-rukh-khan", "apj-abdul-kalam"],
    fieldSections: [
      {
        field: "Indian Political Leaders",
        slugs: ["mahatma-gandhi", "jawaharlal-nehru", "indira-gandhi"],
        text: "Gandhi led India's nonviolent independence movement, Nehru became its first prime minister in 1947, and Indira Gandhi later led the country as prime minister in two separate periods.",
      },
      {
        field: "Indian Reformers and Freedom Fighters",
        slugs: ["br-ambedkar", "rani-lakshmibai", "bhagat-singh"],
        text: "Ambedkar chaired the committee that drafted India's Constitution, Rani Lakshmibai resisted British annexation of Jhansi, and Bhagat Singh became a symbol of revolutionary resistance to colonial rule.",
      },
      {
        field: "Indian Scientists",
        slugs: ["srinivasa-ramanujan", "cv-raman", "apj-abdul-kalam"],
        text: "Ramanujan made major contributions to number theory, C. V. Raman won the Nobel Prize in Physics for the Raman effect, and Kalam led key work in India's missile and space programmes before serving as president.",
      },
      {
        field: "Indian Space and Nuclear Pioneers",
        slugs: ["homi-bhabha", "vikram-sarabhai", "kalpana-chawla"],
        text: "Bhabha founded India's atomic energy programme, Sarabhai is regarded as the father of its space programme, and Chawla became the first woman of Indian origin to travel to space.",
      },
      {
        field: "Indian Writers and Poets",
        slugs: ["rabindranath-tagore", "rk-narayan", "arundhati-roy"],
        text: "Tagore was the first Indian Nobel laureate, Narayan created the fictional town of Malgudi, and Roy won the Booker Prize for The God of Small Things.",
      },
      {
        field: "Indian Music and Film Icons",
        slugs: ["lata-mangeshkar", "ar-rahman", "satyajit-ray", "amitabh-bachchan"],
        text: "Mangeshkar's playback singing spanned more than seven decades, Rahman won Academy Awards for Slumdog Millionaire, Ray directed the Apu Trilogy, and Bachchan has been a leading Hindi film star since the 1970s.",
      },
      {
        field: "Famous Women Personalities of India",
        slugs: [
          "indira-gandhi",
          "rani-lakshmibai",
          "lata-mangeshkar",
          "kalpana-chawla",
          "mary-kom",
          "pv-sindhu",
          "pt-usha",
          "saina-nehwal",
        ],
        text: "Indira Gandhi served as prime minister in two separate periods, Rani Lakshmibai resisted British annexation of Jhansi, Lata Mangeshkar's playback singing spanned more than seven decades, and Kalpana Chawla became the first woman of Indian origin to travel to space. In sport, Mary Kom won multiple world amateur boxing titles, P. V. Sindhu and Saina Nehwal won Olympic badminton medals, and P. T. Usha won four Asian Games gold medals.",
      },
      {
        field: "Indian Sports Stars",
        slugs: [
          "sachin-tendulkar",
          "virat-kohli",
          "mary-kom",
          "neeraj-chopra",
          "milkha-singh",
          "viswanathan-anand",
          "pt-usha",
          "sunil-chhetri",
          "saina-nehwal",
        ],
        text: "Tendulkar scored 100 international centuries, Kohli captained India across formats, Mary Kom won multiple world amateur boxing titles, and Chopra won Olympic gold in the javelin throw. Milkha Singh won Commonwealth and Asian Games sprint gold, Anand became a World Chess Champion, Usha won four Asian Games gold medals, Chhetri is India's record international goalscorer, and Nehwal won Olympic badminton bronze.",
      },
      {
        field: "Indian Business and Technology Leaders",
        slugs: ["ratan-tata", "mukesh-ambani", "sundar-pichai", "satya-nadella"],
        text: "Tata led the Tata Group's global expansion, Ambani chairs Reliance Industries, Pichai leads Google and Alphabet, and Nadella leads Microsoft.",
      },
    ],
    externalLinks: [
      {
        label: "List of Indians — Wikipedia",
        href: "https://en.wikipedia.org/wiki/List_of_Indians",
        description:
          "Wikipedia's index of notable Indian people by field, with links to individual biographies.",
      },
      {
        label: "India — Encyclopaedia Britannica",
        href: "https://www.britannica.com/place/India",
        description:
          "Britannica's country article covering India's geography, history, people and culture.",
      },
      {
        label: "National Portal of India",
        href: "https://www.india.gov.in/",
        description: "The official portal of the Government of India.",
      },
      {
        label: "Incredible India — Ministry of Tourism",
        href: "https://www.incredibleindia.org/",
        description: "The official tourism portal of India's Ministry of Tourism.",
      },
    ],
  },
};

export function getCountryContent(slug: string): CountryContent | undefined {
  return countryContent[slug];
}
