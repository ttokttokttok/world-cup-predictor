// A working set of national teams for the 2026 World Cup demo. Flag emoji +
// the search phrasing the scrapers use for each team.
export type Team = {
  code: string;
  name: string;
  flag: string;
};

export const TEAMS: Team[] = [
  { code: "ARG", name: "Argentina", flag: "🇦🇷" },
  { code: "BRA", name: "Brazil", flag: "🇧🇷" },
  { code: "FRA", name: "France", flag: "🇫🇷" },
  { code: "ENG", name: "England", flag: "🇬🇧" },
  { code: "ESP", name: "Spain", flag: "🇪🇸" },
  { code: "GER", name: "Germany", flag: "🇩🇪" },
  { code: "POR", name: "Portugal", flag: "🇵🇹" },
  { code: "NED", name: "Netherlands", flag: "🇳🇱" },
  { code: "BEL", name: "Belgium", flag: "🇧🇪" },
  { code: "ITA", name: "Italy", flag: "🇮🇹" },
  { code: "CRO", name: "Croatia", flag: "🇭🇷" },
  { code: "URU", name: "Uruguay", flag: "🇺🇾" },
  { code: "USA", name: "United States", flag: "🇺🇸" },
  { code: "MEX", name: "Mexico", flag: "🇲🇽" },
  { code: "CAN", name: "Canada", flag: "🇨🇦" },
  { code: "JPN", name: "Japan", flag: "🇯🇵" },
  { code: "KOR", name: "South Korea", flag: "🇰🇷" },
  { code: "MAR", name: "Morocco", flag: "🇲🇦" },
  { code: "SEN", name: "Senegal", flag: "🇸🇳" },
  { code: "COL", name: "Colombia", flag: "🇨🇴" },
  { code: "SUI", name: "Switzerland", flag: "🇨🇭" },
  { code: "DEN", name: "Denmark", flag: "🇩🇰" },
  { code: "POL", name: "Poland", flag: "🇵🇱" },
  { code: "AUS", name: "Australia", flag: "🇦🇺" },
  { code: "NGA", name: "Nigeria", flag: "🇳🇬" },
  { code: "GHA", name: "Ghana", flag: "🇬🇭" },
  { code: "ECU", name: "Ecuador", flag: "🇪🇨" },
  { code: "SRB", name: "Serbia", flag: "🇷🇸" },
  { code: "AUT", name: "Austria", flag: "🇦🇹" },
];

export function teamByCode(code: string): Team | undefined {
  return TEAMS.find((t) => t.code === code);
}
