import { queryToGroups } from "../search/query.ts";

type Community = {
  name: string;
  description: string | null;
  category: string | null;
};

// These aliases describe the sample directory categories, not member capabilities.
const CATEGORY_ALIASES: Record<string, string> = {
  "home services": "electrician electrical plumber plumbing home repairs appliance maintenance",
  "fitness & sports": "yoga fitness sports",
  "tutors & education": "maths mathematics tutor tuition teacher education",
  "software & it": "website web developer software ecommerce cloud",
  "video & content": "video editing editor production",
  "accounting & tax": "accountant chartered gst bookkeeping tax",
  "digital marketing": "digital marketing advertising social media",
  "logistics & delivery": "logistics delivery transport",
  "retail & distribution": "wholesale wholesaler packaging supplies",
};

export function suggestSampleCommunities<T extends Community>(query: string, communities: T[]): T[] {
  const { groups } = queryToGroups(query);
  if (!groups.length) return [];

  return communities
    .map((community) => {
      const text = [
        community.name,
        community.description,
        community.category,
        CATEGORY_ALIASES[community.category?.toLowerCase() ?? ""],
      ].filter(Boolean).join(" ").toLowerCase();
      const words = text.match(/[a-z0-9]+/g) ?? [];
      const score = groups.filter((group) =>
        group.split("|").some((term) => {
          const parts = term.split(" ");
          if (parts.length > 1) return text.includes(term);
          return words.some((word) => word === term || word === `${term}s` || `${word}s` === term);
        }),
      ).length;
      return { community, score };
    })
    .filter(({ score }) => score >= Math.ceil(groups.length / 2))
    .sort((a, b) => b.score - a.score || a.community.name.localeCompare(b.community.name))
    .map(({ community }) => community);
}
