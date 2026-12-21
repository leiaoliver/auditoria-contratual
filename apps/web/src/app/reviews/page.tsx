import { Suspense } from "react";
import { PageHeader } from "@/components/molecules/page-header";
import { CockpitTemplate } from "@/components/templates/cockpit-template";
import { HeaderFallback, HeaderSection } from "../_sections/header-section";
import { ReviewsFallback, ReviewsSection } from "../_sections/reviews-section";

export default function ReviewsPage() {
  return (
    <CockpitTemplate
      header={
        <Suspense fallback={<HeaderFallback />}>
          <HeaderSection section="reviews" />
        </Suspense>
      }
    >
      <PageHeader
        title="Revisão de eventos"
        description="Eventos extraídos dos documentos pela IA. Eles só alteram o cálculo depois de aprovados; ao aprovar, o contrato é reauditado na hora."
      />
      <div className="max-w-3xl">
        <Suspense fallback={<ReviewsFallback />}>
          <ReviewsSection />
        </Suspense>
      </div>
    </CockpitTemplate>
  );
}
