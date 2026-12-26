/** Copy shared by every page. Each page's own copy is in the file named after it. */
const repository =
  process.env.REPO_URL ||
  (process.env.GITHUB_REPOSITORY
    ? `https://github.com/${process.env.GITHUB_REPOSITORY}`
    : undefined);

export const site = {
  /** Used when there is no packaged release; web/public/firmware/index.json overrides it. */
  project: {
    name: "Tea Pet Gadget",
    tagline: "A tea timer with a pixel pet",
    description: "A steeping timer with a pixel pet companion for the M5Stack Stopwatch.",
  },
  /** Source link for forks: REPO_URL, else GitHub Actions' repository, else none. */
  repository,
  /** Paths are site-relative; pass them through withBase. */
  nav: [
    { label: "Home", path: "" },
    { label: "Install", path: "install/" },
    { label: "Make your own", path: "makers/" },
    { label: "Desktop app", path: "studio/" },
    { label: "Command line", path: "cli/" },
  ],
  /** The credit the art's licence asks for. Terms are in CREDITS.md. */
  artCredit: {
    text: "Sprout and the meadow are from Sprout Lands by",
    link: "Cup Nooble",
    href: "https://cupnooble.itch.io/sprout-lands-asset-pack",
  },
};

/** Link to a file in the repository, or undefined when the source is not known. */
export function repoFile(path: string): string | undefined {
  return repository && `${repository}/blob/main/${path}`;
}
