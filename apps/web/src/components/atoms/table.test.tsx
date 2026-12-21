import { render, screen } from "@testing-library/react";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "./table";

describe("Table", () => {
  it("renderiza uma tabela acessível", () => {
    render(
      <Table>
        <TableCaption>Passos</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Passo</TableHead>
            <TableHead>Valor</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Valor medido</TableCell>
            <TableCell>1.000,00</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByRole("table", { name: "Passos" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    expect(screen.getByRole("cell", { name: "1.000,00" })).toBeInTheDocument();
  });
});
