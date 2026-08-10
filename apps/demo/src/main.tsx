import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { router } from "./routes";
import { OfflineDemo } from "./OfflineDemo";
import "./styles.css";

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;

const root = createRoot(document.getElementById("root")!);

if (url) {
  const client = new ConvexReactClient(url);
  root.render(
    <StrictMode>
      <ConvexProvider client={client}>
        <RouterProvider router={router} />
      </ConvexProvider>
    </StrictMode>,
  );
} else {
  // Graph demos and UI review work without a Convex deployment.
  root.render(
    <StrictMode>
      <OfflineDemo />
    </StrictMode>,
  );
}
