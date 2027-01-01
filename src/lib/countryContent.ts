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
      "India has produced personalities who shaped world history, science, cinema, music, sport and business — from Mahatma Gandhi and B. R. Ambedkar to Srinivasa Ramanujan, Rabindranath Tagore, Sachin Tendulkar and Shah Rukh Khan. This page brings together 150 famous personalities of India documented on ProfileBook, each with biography, birthplace, career highlights, awards and frequently asked questions.",
      "The list mixes historical figures such as Jawaharlal Nehru, Rani Lakshmibai, C. V. Raman and A. P. J. Abdul Kalam with modern names from film, cricket and technology. Ages and birthdays are calculated from the birth dates recorded in each profile; deceased personalities are shown with their birth and death years.",
    ],
    aboutSubheading: "Famous Personalities of India by Profession",
    quickAnswers: [
      "Looking for a famous person from India? Start with the featured profiles in the ranked list above — Mahatma Gandhi, Sachin Tendulkar, Shah Rukh Khan and A. P. J. Abdul Kalam — then browse the full list by profession using the chips above the list.",
    ],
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
  argentina: {
    intro: [
      "Argentina has produced personalities known across the world in football, literature, music, film, science and public life — from Lionel Messi and Diego Maradona to Jorge Luis Borges, Eva Perón, Pope Francis and Carlos Gardel. This page brings together 100 famous personalities of Argentina documented on ProfileBook, each with biography, birthplace, career highlights, awards and frequently asked questions.",
      "Football is a natural starting point, with World Cup winners from Mario Kempes and Daniel Passarella to Ángel Di María and Julián Álvarez, but the list also covers tango and rock musicians, Nobel Prize-winning scientists, writers, actors and political leaders. Ages and birthdays are calculated from the birth dates recorded in each profile; deceased personalities are shown with their birth and death years.",
    ],
    featuredSlugs: ["lionel-messi", "diego-maradona", "eva-peron", "jorge-luis-borges"],
    aboutSubheading: "Famous Personalities of Argentina by Profession",
    quickAnswers: [
      "Looking for a famous person from Argentina? Start with the featured profiles in the ranked list above — Lionel Messi, Diego Maradona, Eva Perón and Jorge Luis Borges — then browse the full list by profession using the chips above the list.",
    ],
    faqs: [
      {
        q: "Who is the most famous person from Argentina?",
        a: "There is no single official answer, because it depends on the field. Lionel Messi and Diego Maradona are among the most recognised Argentines in sport, Jorge Luis Borges in literature, Eva Perón in politics and Pope Francis in religion. Messi is listed first in ProfileBook's editorial selection on this page.",
      },
      {
        q: "Who is the most famous living person from Argentina?",
        a: "There is no official measure that settles this. Lionel Messi is one of the most recognised living Argentines worldwide through football, while names such as Javier Milei in politics and Ricardo Darín in cinema are widely known in their fields.",
      },
      {
        q: "Which Argentine footballers are listed on ProfileBook?",
        a: "Among the famous personalities of Argentina listed here, the footballers include Lionel Messi, Diego Maradona, Alfredo Di Stéfano, Mario Kempes, Gabriel Batistuta, Juan Román Riquelme, Javier Zanetti, Sergio Agüero, Ángel Di María, Paulo Dybala, Lautaro Martínez and Julián Álvarez.",
      },
      {
        q: "How many times has Argentina won the FIFA World Cup?",
        a: "Argentina has won the FIFA World Cup three times: in 1978, 1986 and 2022. Diego Maradona captained the 1986 winning team and Lionel Messi captained the 2022 winning team.",
      },
      {
        q: "Which Argentines have won Nobel Prizes?",
        a: "Argentine Nobel laureates include Carlos Saavedra Lamas (Peace, 1936), Bernardo Houssay (Physiology or Medicine, 1947), Luis Federico Leloir (Chemistry, 1970), Adolfo Pérez Esquivel (Peace, 1980) and César Milstein (Physiology or Medicine, 1984). Houssay, Leloir and Milstein are profiled on this page.",
      },
      {
        q: "Who is the president of Argentina?",
        a: "Javier Milei is the president of Argentina. He took office in December 2023 after winning the 2023 presidential election.",
      },
      {
        q: "Who are the most famous Argentine writers?",
        a: "Jorge Luis Borges and Julio Cortázar are among the most widely read Argentine writers internationally. This page also profiles Ernesto Sabato, Adolfo Bioy Casares, Manuel Puig, Roberto Arlt, Alejandra Pizarnik and Alfonsina Storni.",
      },
      {
        q: "Who is the most famous Argentine singer?",
        a: "Carlos Gardel is the most iconic voice of tango and remains a symbol of Argentine music. Other widely known Argentine singers profiled here include Mercedes Sosa, Gustavo Cerati, Charly García, Fito Páez and Andrés Calamaro. There is no single official fame ranking.",
      },
    ],
    fieldSections: [
      {
        field: "Argentine Football Legends",
        slugs: ["lionel-messi", "diego-maradona", "alfredo-di-stefano", "mario-kempes"],
        text: "Messi captained Argentina to the 2022 World Cup, Maradona captained the 1986 winners, Di Stéfano starred for Real Madrid in the 1950s, and Kempes was top scorer when Argentina won its first World Cup in 1978.",
      },
      {
        field: "Argentine Political Leaders",
        slugs: ["eva-peron", "juan-peron", "raul-alfonsin", "cristina-fernandez-de-kirchner"],
        text: "Eva Perón became a defining figure of Peronism alongside President Juan Perón, Alfonsín led Argentina's return to democracy in 1983, and Cristina Fernández de Kirchner served two terms as president.",
      },
      {
        field: "Argentine Writers and Poets",
        slugs: ["jorge-luis-borges", "julio-cortazar", "ernesto-sabato", "alfonsina-storni"],
        text: "Borges reshaped the modern short story, Cortázar wrote the novel Hopscotch, Sabato combined physics with fiction and human-rights work, and Storni was a leading postmodernist poet.",
      },
      {
        field: "Argentine Scientists",
        slugs: ["bernardo-houssay", "luis-federico-leloir", "cesar-milstein", "juan-martin-maldacena"],
        text: "Houssay, Leloir and Milstein each won Nobel Prizes for work in medicine and chemistry, and Maldacena proposed the AdS/CFT correspondence in theoretical physics.",
      },
      {
        field: "Argentine Music Icons",
        slugs: ["carlos-gardel", "astor-piazzolla", "mercedes-sosa", "gustavo-cerati"],
        text: "Gardel defined tango singing, Piazzolla created nuevo tango, Sosa became a leading voice of Latin American folk music, and Cerati fronted the rock band Soda Stereo.",
      },
      {
        field: "Argentine Film and Acting Stars",
        slugs: ["ricardo-darin", "norma-aleandro", "lucrecia-martel", "juan-jose-campanella"],
        text: "Darín starred in The Secret in Their Eyes, Aleandro won international acclaim for The Official Story, Martel directed La Ciénaga and Zama, and Campanella directed the Academy Award-winning The Secret in Their Eyes.",
      },
      {
        field: "Famous Women Personalities of Argentina",
        slugs: ["eva-peron", "cristina-fernandez-de-kirchner", "mercedes-sosa", "gabriela-sabatini", "luciana-aymar", "paula-pareto", "alfonsina-storni", "lucrecia-martel"],
        text: "Eva Perón shaped Argentine politics in the 1940s, Cristina Fernández de Kirchner served two presidential terms, and Mercedes Sosa carried Argentine folk music worldwide. In sport, Sabatini won the 1990 US Open, Aymar won Olympic hockey medals, and Pareto won Olympic judo gold; Storni and Martel are leading figures in poetry and film.",
      },
      {
        field: "Argentine Sports Stars Beyond Football",
        slugs: ["juan-manuel-fangio", "gabriela-sabatini", "juan-martin-del-potro", "manu-ginobili", "luciana-aymar", "paula-pareto"],
        text: "Fangio won five Formula One world championships, Sabatini and del Potro won US Open singles titles, Ginóbili won four NBA championships with San Antonio, Aymar won Olympic field hockey medals, and Pareto won Olympic judo gold in 2016.",
      },
      {
        field: "Argentine Business and Technology Leaders",
        slugs: ["marcos-galperin", "eduardo-eurnekian", "paolo-rocca", "martin-migoya"],
        text: "Galperin co-founded Mercado Libre, Eurnekian built the Corporación América group, Rocca leads the Techint steel and engineering group, and Migoya co-founded the software company Globant.",
      },
    ],
    externalLinks: [
      {
        label: "List of Argentines — Wikipedia",
        href: "https://en.wikipedia.org/wiki/List_of_Argentines",
        description: "Wikipedia's index of notable Argentine people by field, with links to individual biographies.",
      },
      {
        label: "Argentina — Encyclopaedia Britannica",
        href: "https://www.britannica.com/place/Argentina",
        description: "Britannica's country article covering Argentina's geography, history, people and culture.",
      },
      {
        label: "Argentina.gob.ar — Official Government Portal",
        href: "https://www.argentina.gob.ar/",
        description: "The official portal of the Argentine national government (in Spanish).",
      },
      {
        label: "Visit Argentina — Official Tourism",
        href: "https://www.argentina.travel/en",
        description: "The official tourism portal of Argentina, in English.",
      },
    ],
  },

};

export function getCountryContent(slug: string): CountryContent | undefined {
  return countryContent[slug];
}
