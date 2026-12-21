import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { pendingEventFixture } from "@/test/fixtures";
import { EventReviewList } from "./event-review-list";

describe("EventReviewList", () => {
  it("mostra o evento extraído com o trecho literal", () => {
    render(<EventReviewList events={[pendingEventFixture]} canReview reviewAction={jest.fn()} />);
    expect(screen.getByRole("heading", { name: "Aditivo de preço (LPU)" })).toBeInTheDocument();
    expect(screen.getByText("Extraído por IA")).toBeInTheDocument();
    expect(screen.getByText("Novo preço a partir de setembro.")).toBeInTheDocument();
  });

  it("aprovar envia o evento e mostra o resultado da reauditoria", async () => {
    const review = jest.fn().mockResolvedValue({ ok: true, message: "Evento aprovado. Reauditoria: 1 exceção(ões) nova(s)." });
    render(<EventReviewList events={[pendingEventFixture]} canReview reviewAction={review} />);
    await userEvent.type(screen.getByLabelText(/Nota da revisão/), "Conferido no PDF.");
    await userEvent.click(screen.getByRole("button", { name: "Aprovar evento" }));

    await waitFor(() => expect(review).toHaveBeenCalled());
    const formData: FormData = review.mock.calls[0][1];
    expect(formData.get("eventId")).toBe("ev2");
    expect(formData.get("status")).toBe("APPROVED");
    expect(formData.get("reviewNote")).toBe("Conferido no PDF.");
    expect(await screen.findByRole("status")).toHaveTextContent("Reauditoria: 1 exceção(ões) nova(s).");
  });

  it("perfil de leitura não vê as ações", () => {
    render(<EventReviewList events={[pendingEventFixture]} canReview={false} reviewAction={jest.fn()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("lista vazia avisa que não há pendências", () => {
    render(<EventReviewList events={[]} canReview reviewAction={jest.fn()} />);
    expect(screen.getByText("Nenhum evento aguardando revisão.")).toBeInTheDocument();
  });
});
