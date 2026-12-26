/** The body of a declared channel whose feature does not exist yet. */
export const notBuilt = (channel: string) => (): never => {
  throw new Error(`${channel} is not built yet`);
};
