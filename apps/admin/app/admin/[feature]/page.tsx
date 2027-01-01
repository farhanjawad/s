import { phase1Features } from "@scientica/console/lib/console/features";

export function generateStaticParams() {
  return phase1Features
    .filter(feature => feature.surface === "admin")
    .map(feature => ({ feature: feature.href.split("/").pop() ?? "" }));
}

export default async function AdminFeaturePage({
  params,
}: {
  params: Promise<{ feature: string }>;
}) {
  const { feature } = await params;
  const definition = phase1Features.find(item =>
    item.surface === "admin" && item.href.endsWith(`/${feature}`),
  );
  return (
    <section>
      <h1>{definition?.label ?? "Admin feature"}</h1>
      <p>Phase 1 route placeholder for {feature}.</p>
    </section>
  );
}
