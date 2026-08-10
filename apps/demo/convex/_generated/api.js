export const api = new Proxy(
  {},
  {
    get(_t, module) {
      return new Proxy(
        {},
        {
          get(_t2, fn) {
            return `${String(module)}.${String(fn)}`;
          },
        },
      );
    },
  },
);

export const internal = api;
