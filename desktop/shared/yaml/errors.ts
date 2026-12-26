export type YamlEditCode =
  | "invalid" // the input text or key path does not parse
  | "not-found"
  | "exists"
  | "unsupported" // a shape that cannot be edited without damaging the text
  | "bad-value" // a value that cannot be written as YAML
  | "verify"; // the edited text did not read back as intended

export class YamlEditError extends Error {
  constructor(
    readonly code: YamlEditCode,
    message: string,
  ) {
    super(message);
    this.name = "YamlEditError";
  }
}
