import AuthButton from "../components/AuthButton";
import { createClient } from "@/utils/supabase/server";
import { ResourceListItem } from "@/components/ResourceListItem";
import React from "react";

const getData = async () => {
  const supabase = await createClient();

  const { data } = await supabase
    .from("resource")
    .select("*")
    .eq("consumed", false);

  return data;
};

export default async function Index() {
  const data = await getData();

  return (
    <div className="flex-1 w-full flex flex-col items-center">
      <nav className="w-full flex justify-center border-b border-b-foreground/10 min-h-16">
        <div className="w-full max-w-3xl flex justify-between items-center gap-4 px-4 py-3 text-sm">
          <span className="font-semibold tracking-tight shrink-0">ictl</span>
          <div className="min-w-0">
            <AuthButton />
          </div>
        </div>
      </nav>
      <div className="mt-6 mb-12 flex flex-col gap-y-8 justify-start w-full max-w-3xl px-4">
        {data?.map((resource) => (
          <React.Fragment key={resource.id}>
            <ResourceListItem resource={resource} />
            <hr />
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
