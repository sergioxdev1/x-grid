import { test, expect } from "@playwright/test";
test("mobile library, editing and installation guide fit the screen", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByLabel("Nombre del libro")).toHaveValue(
    "Presupuesto mensual",
  );
  await page.getByLabel("Abrir biblioteca").click();
  await page.getByRole("button", { name: "Nuevo libro" }).click();
  await page
    .getByRole("button", { name: "Libro en blanco", exact: false })
    .click();
  await expect(page.getByLabel("Nombre del libro")).toHaveValue(
    "Libro sin título",
  );
  await page.getByLabel("Barra de fórmulas").fill("Hola desde mi teléfono");
  await page.getByLabel("Barra de fórmulas").press("Enter");
  await expect(page.locator('[data-cell="A1"]')).toHaveText(
    "Hola desde mi teléfono",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByLabel("Abrir biblioteca").click();
  await page
    .getByRole("button", { name: "Instalar aplicación", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Añadir a pantalla de inicio",
  );
  await page.getByLabel("Cerrar diálogo").click();
});
