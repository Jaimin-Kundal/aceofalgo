import { after } from "next/server";
import { revalidatePath } from "next/cache";

/**
 * Makes every page show the latest data. A page that was already being built
 * when the data changed is saved afterwards with the old data, so a second
 * refresh follows once such builds have finished.
 */
export function refreshSite() {
  revalidatePath("/", "layout");
  after(async () => {
    await new Promise((r) => setTimeout(r, 3000));
    revalidatePath("/", "layout");
  });
}
