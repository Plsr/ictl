"use server";

import { createClient } from "@/utils/supabase/server";

export const markResourceConsumed = async (resourceId: number) => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("resource")
    .update({ consumed: true })
    .eq("id", resourceId)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
};
