"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";

export const archiveArticle = async (articleId: string) => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const { error } = await supabase
    .from("articles")
    .update({
      status: "archived",
      read_at: new Date().toISOString(),
    })
    .eq("id", articleId)
    .eq("user_id", user.id)
    .eq("status", "unread");

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/");
};
