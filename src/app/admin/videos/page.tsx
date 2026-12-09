import { asc } from "drizzle-orm";
import { db } from "@/db";
import { featuredVideos } from "@/db/schema";
import { upsertVideo } from "@/app/actions/admin";
import { Split } from "@/components/admin/AdminNav";
import { ActionForm, Field } from "@/components/admin/ActionForm";

export default async function AdminVideos({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const id = (await searchParams).id;
  const list = await db.select().from(featuredVideos).orderBy(asc(featuredVideos.sortOrder));
  const v = list.find((x) => x.id === id);
  return (
    <Split
      form={
        <>
      <h1 className="font-display text-2xl font-bold">{v ? "ভিডিও এডিট" : "ফিচার্ড ভিডিও যোগ"}</h1>
      <ActionForm action={upsertVideo} key={v?.id ?? "new"} resetOnSuccess={!v}>
        {v && <input type="hidden" name="id" value={v.id} />}
        <Field label="YouTube বা Facebook লিংক"><input name="url" className="input" defaultValue={v?.url} required /></Field>
        <Field label="শিরোনাম (বাংলা)"><input name="titleBn" className="input" defaultValue={v?.titleBn} required /></Field>
        <Field label="থাম্বনেইল লিংক (Facebook ভিডিওর জন্য)"><input name="thumbnailUrl" className="input" defaultValue={v?.thumbnailUrl ?? ""} /></Field>
        <Field label="ক্রম (ছোট সংখ্যা আগে)"><input name="sortOrder" type="number" className="input" defaultValue={v?.sortOrder ?? 0} /></Field>
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={v?.isActive ?? true} /> দেখাও</label>
      </ActionForm>
        </>
      }
    >
      <ul className="card divide-y divide-line text-sm">
        {list.map((x) => (
          <li key={x.id}><a href={`/admin/videos?id=${x.id}`} className="flex justify-between p-3"><span>{x.sortOrder}. {x.titleBn}</span><span className="text-muted">{x.platform}{!x.isActive && " (লুকানো)"}</span></a></li>
        ))}
      </ul>
    </Split>
  );
}
