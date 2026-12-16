export interface CategoryContent {
  intro: string[];
  covers: string;
  selection: string;
  faqs: { question: string; answer: string }[];
}

export const categoryContent: Record<string, CategoryContent> = {
  youtubers: {
    intro: [
      "This category profiles people who built their public careers mainly through online video. A YouTuber may publish entertainment, gaming, education, comedy, challenges, reviews or documentary-style videos, and the channel itself often becomes the work people know them for. ProfileBook looks beyond a channel name: each profile explains who the creator is, where they come from, the videos or projects that shaped their career, and the awards recorded in our local data.",
      "Online video careers can change quickly, so these pages focus on durable milestones rather than day-to-day subscriber or view counts. That keeps the biography useful even when platform numbers move. Readers can open a full profile for birth details, languages, key works, awards and frequently asked questions, then follow same-country related profiles to discover other personalities from the creator's home country.",
    ],
    covers:
      "The category covers independent video creators and streamers whose main public identity comes from a YouTube channel. It is separate from Professional Gamers, where competitive play is the central career, and from Instagram & TikTok Stars, where short-form social platforms are the main stage. Some creators work across several platforms, so ProfileBook places them by the work that best defines their public career.",
    selection:
      "Profiles are selected for a recognisable body of online video work and enough reliable biographical information to build a complete page. We do not rank creators by follower totals on this page, and we do not add subscriber claims that would go out of date. New profiles are added gradually as verified facts, key works and awards can be checked.",
    faqs: [
      {
        question: "Who is included in the Famous YouTubers category?",
        answer:
          "Creators whose public career is centred on a YouTube channel. The profiles currently listed on this page are shown above, with a full biography page for each person.",
      },
      {
        question: "Why are subscriber counts not shown here?",
        answer:
          "Subscriber and view counts change constantly. ProfileBook focuses on career milestones, key works and awards so the profile stays accurate for longer.",
      },
      {
        question: "What will I find on a YouTuber profile?",
        answer:
          "Each profile includes a biography, quick facts, key works with years, awards where verified, frequently asked questions and related profiles from the same country.",
      },
      {
        question: "How is this different from Professional Gamers?",
        answer:
          "YouTubers are grouped by video creation, while Professional Gamers are grouped by competitive esports careers, even when a gamer also streams or uploads videos.",
      },
    ],
  },
  gamers: {
    intro: [
      "Professional Gamers profiles cover esports players and competitive gaming personalities whose careers are built around tournaments, teams, leagues and live competition. Unlike general video creators, the defining work here is performance in a game: qualifying, winning titles, representing a team and building a reputation against other skilled players. Each ProfileBook page explains the player's background, the game or scene they are known for, and the career moments recorded in our data.",
      "Gaming careers often begin with an online alias, so profiles connect the player's real name with the name fans know from competition. We highlight dated milestones such as professional debuts, championship runs and major awards instead of temporary rankings. That gives readers a clear career timeline and helps separate long-term achievement from short-lived online attention.",
    ],
    covers:
      "This category covers professional esports competitors and gaming personalities recognised for competitive play. It can include players from different games and countries, and some may also livestream or create videos. When competition is the main career, the profile belongs here; when a YouTube channel is the main career, it belongs with Famous YouTubers instead.",
    selection:
      "Players are selected for a documented competitive career, notable tournament results or a lasting place in gaming culture. ProfileBook does not invent rankings, prize totals or win records. Awards and key works are shown only where they are already recorded in the profile data, and new gamers are added as reliable biographical details become available.",
    faqs: [
      {
        question: "Who counts as a Professional Gamer on ProfileBook?",
        answer:
          "A person whose public career is centred on competitive gaming, esports teams or tournaments. The current profiles are listed above.",
      },
      {
        question: "Do profiles show real names as well as gamer tags?",
        answer:
          "Yes. Where the local profile data records both, the page connects the player's real name with the alias used in competition.",
      },
      {
        question: "What career details are included?",
        answer:
          "Profiles include biography, quick facts, key career works with years, verified awards, frequently asked questions and same-country related profiles.",
      },
      {
        question: "Why are live rankings not listed?",
        answer:
          "Rankings change from event to event. Dated titles, debuts and awards give a more stable picture of a player's career.",
      },
    ],
  },
  "startup-founders": {
    intro: [
      "Startup Founders profiles focus on people who started companies and shaped new products, services or industries. A founder's story is usually told through the companies they built, the problems those companies set out to solve, and the decisions that moved an idea from a small team to a widely known business. ProfileBook profiles connect that company history with the founder's own biography, background and recorded honours.",
      "This category is about founding rather than simply holding a senior job. Some founders later become chief executives, investors or public figures, but the profile starts with what they created. Key works are listed with years so readers can follow the order in which companies, products and leadership roles appeared, without relying on changing valuation or wealth figures.",
    ],
    covers:
      "The category covers founders and co-founders of startups and technology companies. It sits beside Entrepreneurs & CEOs, which is broader and includes established business leaders who may not have founded the company they run. A person is placed here when starting a company is the clearest defining part of their public career.",
    selection:
      "Founders are selected for companies or products with a clear public record and enough reliable information for a complete biography. We avoid net-worth estimates and private financial claims. Company milestones, public roles and awards are included only where they are recorded in the existing profile data and can be presented with a year or clear context.",
    faqs: [
      {
        question: "Who is included in Startup Founders?",
        answer:
          "People known for founding or co-founding a startup or technology company. The profiles currently in the category are shown above.",
      },
      {
        question: "How is this different from Entrepreneurs & CEOs?",
        answer:
          "Startup Founders centres on people who created companies. Entrepreneurs & CEOs is wider and can include leaders of established businesses.",
      },
      {
        question: "What does a founder profile include?",
        answer:
          "A biography, quick facts, dated company and career milestones, verified awards, frequently asked questions and related profiles from the same country.",
      },
      {
        question: "Are company valuations shown?",
        answer:
          "No. Valuations and wealth estimates change often and can be disputed, so profiles focus on founding history and public career milestones.",
      },
    ],
  },
  "social-media-influencers": {
    intro: [
      "Instagram & TikTok Stars profiles cover creators who became known through short-form video, photography, dance, comedy and everyday social media posts. Their careers often grow from a recognisable style or repeatable format rather than a single film, album or match. ProfileBook explains who the creator is, how their public career developed, and which dated milestones are recorded in our local profile data.",
      "Social platforms change quickly, and follower totals can rise or fall without changing the person's story. For that reason, these pages avoid treating a follower count as the biography. They focus on background, creative style, notable breakthroughs, awards and the country links that help readers discover related personalities. Each full profile keeps facts, key works and questions together in one place.",
    ],
    covers:
      "This category covers personalities whose main public identity comes from Instagram, TikTok or similar social platforms. It is different from Famous YouTubers, where a video channel is the main career, and from Fashion Models or Singers, where modelling or music remains the defining profession even if the person is also popular online.",
    selection:
      "Creators are selected for a recognisable public body of work and enough reliable biographical information to support a full profile. We do not rank people on this page by followers, likes or views, and we do not add platform statistics that quickly become stale. New profiles are added gradually as facts and career milestones can be checked.",
    faqs: [
      {
        question: "Who belongs in Instagram & TikTok Stars?",
        answer:
          "Creators whose fame is centred on social media platforms such as Instagram or TikTok. The current category profiles are listed above.",
      },
      {
        question: "Why are follower counts not the focus?",
        answer:
          "Follower counts change constantly. ProfileBook focuses on background, breakthrough work, awards and other durable career facts.",
      },
      {
        question: "What is on each influencer profile?",
        answer:
          "Each page includes a biography, quick facts, key works with years, verified awards, frequently asked questions and same-country related profiles.",
      },
      {
        question: "Can a singer or model appear here?",
        answer:
          "Only when social media creation is the defining career. If music or modelling is the main profession, the profile belongs in that category instead.",
      },
    ],
  },
  wrestlers: {
    intro: [
      "WWE Wrestlers profiles cover professional wrestlers known for ring careers, championship matches, storylines and larger-than-life public personas. A wrestler's biography usually connects the person behind the ring name with the matches and titles that built their reputation. ProfileBook profiles bring those parts together with birth details, career milestones, recorded championships and frequently asked questions.",
      "Professional wrestling sits between sport and entertainment, so a useful profile needs both sides of the career. We highlight dated matches, title wins and honours already recorded in the local data, rather than repeating changing win-loss claims. Readers can then move from a wrestler to related profiles from the same country and explore other sports and entertainment personalities.",
    ],
    covers:
      "This category covers professional wrestlers, especially performers associated with WWE and major televised wrestling. It is separate from Professional Boxers, whose careers are in competitive boxing, and from general Sports Personalities. A wrestler who later acts or presents television can still belong here when wrestling is the career that made them famous.",
    selection:
      "Wrestlers are selected for a documented ring career, major matches or championship history and enough reliable information for a complete biography. We do not invent title counts or match records. Championships and awards are shown only where they are present in the existing profile data, and additional wrestlers will be added as verified details are prepared.",
    faqs: [
      {
        question: "Who is included in WWE Wrestlers?",
        answer:
          "Professional wrestlers whose public career is centred on wrestling, especially major televised promotions. The current profiles are shown above.",
      },
      {
        question: "Do profiles use ring names or real names?",
        answer:
          "Profiles connect the public ring identity with the person's real name where that information is recorded in the local data.",
      },
      {
        question: "What career details are shown?",
        answer:
          "A biography, quick facts, dated key matches or career works, recorded championships and awards, questions and same-country related profiles.",
      },
      {
        question: "How is wrestling different from boxing here?",
        answer:
          "Wrestlers are grouped by professional wrestling careers, while boxers have their own category for competitive boxing records and titles.",
      },
    ],
  },
  journalists: {
    intro: [
      "Famous Journalists profiles cover reporters, correspondents, anchors and broadcasters who helped the public understand major events. Their careers are shaped by assignments, interviews, investigations and the trust built over years of reporting. ProfileBook profiles explain where a journalist worked, which stories or broadcasts defined their career, and which honours are recorded in our local data.",
      "Journalism covers many forms, from war reporting and political interviews to nightly news presentation. A strong profile therefore needs context, not just a list of employers. We use dated key works to show how a career developed and avoid turning awards into unsupported claims. Each page also links to related profiles from the journalist's country, making it easier to compare media figures across generations.",
    ],
    covers:
      "This category covers news reporters, foreign correspondents, anchors and broadcast journalists. It is separate from Television Personalities, where entertainment or talk-show presenting is the main career, and from Authors & Poets, where books and literature define the public work. A journalist who also writes books belongs here when reporting remains the central profession.",
    selection:
      "Journalists are selected for a substantial reporting or broadcasting career and enough reliable biographical information for a complete page. Awards are included only where they are already recorded in the profile data. We do not invent audience figures, story counts or newsroom records, and new profiles are added as verified career details become available.",
    faqs: [
      {
        question: "Who belongs in Famous Journalists?",
        answer:
          "Reporters, correspondents, anchors and broadcasters known for news work. The journalists currently in the category are listed above.",
      },
      {
        question: "What kinds of journalism are covered?",
        answer:
          "The category can include field reporting, international correspondence, investigative work, interviews and television news presentation.",
      },
      {
        question: "What will I find on a journalist profile?",
        answer:
          "A biography, quick facts, dated reporting or broadcasting milestones, verified awards, frequently asked questions and same-country related profiles.",
      },
      {
        question: "How is this different from Television Personalities?",
        answer:
          "Journalists are grouped by news reporting. Television Personalities centres on entertainment, talk shows and general presenting careers.",
      },
    ],
  },
};
