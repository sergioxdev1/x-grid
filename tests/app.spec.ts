import { test, expect, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
async function ready(page: Page) {
  await page.goto("/");
  await expect(page.getByLabel("Nombre del libro")).toHaveValue(
    "Presupuesto mensual",
  );
  await expect(
    page.getByText("Guardado en este dispositivo", { exact: true }),
  ).toBeVisible();
}
async function go(page: Page, address: string) {
  await page.getByLabel("Ir a celda o rango").fill(address);
  await page.getByLabel("Ir a celda o rango").press("Enter");
}
async function write(page: Page, address: string, value: string) {
  await go(page, address);
  await page.getByLabel("Barra de fórmulas").fill(value);
  await page.getByLabel("Barra de fórmulas").press("Enter");
}
test("edits cells, formulas, formats, undo and reloads offline", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ready(page);
  await write(page, "F2", "10");
  await write(page, "F3", "20");
  await write(page, "F4", "=SUM(F2:F3)");
  await expect(page.locator('[data-cell="F4"]')).toHaveText("30");
  await page.getByLabel("Negrita", { exact: true }).click();
  await expect(page.locator('[data-cell="F4"]')).toHaveCSS(
    "font-weight",
    "700",
  );
  await page.getByLabel("Deshacer", { exact: true }).click();
  await expect(page.locator('[data-cell="F4"]')).toHaveCSS(
    "font-weight",
    "400",
  );
  await page.getByLabel("Rehacer", { exact: true }).click();
  await expect(page.locator('[data-cell="F4"]')).toHaveCSS(
    "font-weight",
    "700",
  );
  await expect(
    page.getByText("Disponible offline", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Guardado en este dispositivo", { exact: true }),
  ).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel("Nombre del libro")).toHaveValue(
    "Presupuesto mensual",
  );
  await expect(page.locator('[data-cell="F4"]')).toHaveText("30");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);
  expect(errors).toEqual([]);
});
test("XLSX import and export preserve values, formulas and basic style", async ({
  page,
}, testInfo) => {
  await ready(page);
  const workbook = new ExcelJS.Workbook(),
    ws = workbook.addWorksheet("Ventas");
  ws.getCell("A1").value = "Producto";
  ws.getCell("B1").value = "Total";
  ws.getCell("A2").value = "Servicio";
  ws.getCell("B2").value = 42;
  ws.getCell("B3").value = { formula: "SUM(B2:B2)", result: 42 };
  ws.getCell("A1").font = { bold: true };
  const input = testInfo.outputPath("ventas.xlsx");
  await workbook.xlsx.writeFile(input);
  await page.locator("input[type=file]").setInputFiles(input);
  await expect(page.getByLabel("Nombre del libro")).toHaveValue("ventas");
  await expect(page.locator('[data-cell="B3"]')).toHaveText("42");
  await expect(page.locator('[data-cell="A1"]')).toHaveCSS(
    "font-weight",
    "700",
  );
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  const result = await wait,
    output = new ExcelJS.Workbook();
  await output.xlsx.readFile((await result.path())!);
  expect(output.getWorksheet("Ventas")?.getCell("B3").formula).toBe(
    "SUM(B2:B2)",
  );
  expect(output.getWorksheet("Ventas")?.getCell("B2").value).toBe(42);
});
test("manages sheets, cross sheet formulas, versions, backup and trash", async ({
  page,
}, testInfo) => {
  await ready(page);
  await page.getByLabel("Agregar hoja", { exact: true }).click();
  await write(page, "A1", "7");
  await page.getByLabel("Opciones de hoja").click();
  await page
    .getByRole("button", { name: "Renombrar hoja", exact: true })
    .click();
  await page.getByRole("dialog").getByRole("textbox").fill("Ventas");
  await page.getByRole("button", { name: "Guardar nombre" }).click();
  await page.getByRole("tab", { name: "Hoja 1", exact: true }).click();
  await write(page, "F1", "='Ventas'!A1*2");
  await expect(page.locator('[data-cell="F1"]')).toHaveText("14");
  await page.getByRole("tab", { name: "Archivo", exact: true }).click();
  await page.getByRole("button", { name: "Versiones", exact: true }).click();
  await page.getByRole("button", { name: "Guardar versión actual" }).click();
  await expect(
    page.getByText("Versión guardada en este dispositivo.", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Cerrar diálogo").click();
  await write(page, "F1", "999");
  await page.getByRole("button", { name: "Versiones", exact: true }).click();
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await expect(page.locator('[data-cell="F1"]')).toHaveText("14");
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "XGRID", exact: true }).click();
  const backup = await wait,
    path = testInfo.outputPath("backup.xgrid");
  await backup.saveAs(path);
  await page
    .getByRole("button", { name: "A la papelera", exact: true })
    .click();
  await expect(page.getByLabel("Nombre del libro")).toHaveValue("");
  await page.getByRole("button", { name: "Papelera", exact: true }).click();
  await page
    .getByRole("button", { name: "Restaurar libro", exact: true })
    .click();
  await expect(page.getByLabel("Nombre del libro")).toHaveValue(
    "Presupuesto mensual",
  );
  await page.locator("input[type=file]").setInputFiles(path);
  await expect(page.locator(".book-item")).toHaveCount(2);
});
test("range selection, paste, filter, sorting and keyboard edit work", async ({
  page,
}) => {
  await ready(page);
  await go(page, "F2");
  await page.getByRole("region").focus();
  await page.getByRole("region").evaluate((el) => {
    const data = new DataTransfer();
    data.setData("text/plain", "Zeta\t3\nAlfa\t1\nBeta\t2");
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(page.locator('[data-cell="G4"]')).toHaveText("2");
  await go(page, "F2:G4");
  await page.getByRole("tab", { name: "Datos", exact: true }).click();
  await page.getByRole("button", { name: "Ordenar A → Z" }).click();
  await expect(page.locator('[data-cell="F2"]')).toHaveText("Alfa");
  await page
    .getByRole("button", { name: "Filtrar filas", exact: true })
    .click();
  await page.getByLabel("Filtrar filas", { exact: true }).fill("Beta");
  await expect(page.locator('[data-cell="F3"]')).toHaveText("Beta");
  await expect(page.locator('[data-cell="F2"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Quitar filtro" }).click();
  await go(page, "H2");
  await page.getByRole("region").focus();
  await page.keyboard.press("Enter");
  await page.getByLabel("Editar H2").fill("123");
  await page.getByLabel("Editar H2").press("Tab");
  await expect(page.locator('[data-cell="H2"]')).toHaveText("123");
});
test("blocks a second editor tab without overwriting saved data", async ({
  page,
  context,
}) => {
  await ready(page);
  await write(page, "F1", "Dato protegido");
  await expect(
    page.getByText("Guardado en este dispositivo", { exact: true }),
  ).toBeVisible();
  const second = await context.newPage();
  await second.goto("/");
  await expect(
    second.getByText("X Grid está abierto en otra pestaña.", { exact: false }),
  ).toBeVisible();
  await expect(second.getByLabel("Barra de fórmulas")).toBeDisabled();
  await page.close();
  await second.reload();
  await expect(second.getByLabel("Nombre del libro")).toHaveValue(
    "Presupuesto mensual",
  );
  await expect(second.locator('[data-cell="F1"]')).toHaveText("Dato protegido");
});
test("printing includes populated rows outside the virtual viewport", async ({
  page,
}) => {
  await ready(page);
  await go(page, "A95");
  await page.getByLabel("Barra de fórmulas").fill("Última fila");
  await page.getByLabel("Barra de fórmulas").press("Enter");
  await go(page, "A1");
  await expect(page.locator('[data-cell="A95"]')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page.locator('[data-cell="A95"]')).toHaveText("Última fila");
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
});
