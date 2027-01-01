// What the page does before React renders: fonts, theme and shared styles, and the platform mark.
// Import it first from the entry.
import "@fontsource-variable/nunito";
import "@fontsource/jersey-15/400.css";
import "./theme/index.css";
import "./styles/index.css";

document.documentElement.dataset.platform = window.app.platform;
