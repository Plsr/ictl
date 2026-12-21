"use server";

import { createClient } from "@/utils/supabase/server";

type CreateResourcePayload = {
  link: string;
  title: string;
  consumeTime: number;
  type: "article" | "video";
  notes?: string;
};

export const createResource = async (payload: CreateResourcePayload) => {
  const supabase = await createClient();

  const { consumeTime, ...rest } = payload;
  const { data, error } = await supabase
    .from("resource")
    .insert({ consume_time_seconds: consumeTime, ...rest })
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
};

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
