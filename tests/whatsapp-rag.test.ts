import { describe, expect, test } from "bun:test";
import { publicClinicFacts, retrieveClinicFacts, validateGroundedAnswer, clinicHandoff } from "../src/lib/whatsapp-rag";

describe("public clinic WhatsApp RAG", () => {
  test("retrieves by vector meaning and rejects irrelevant documents", () => {
    const facts = [{ id: "hours",title:"Hours",text:"Open" },{ id:"services",title:"Services",text:"Acne" }];
    expect(retrieveClinicFacts(facts,[[1,0],[0,1]],[0,1]).map(f=>f.id)).toEqual(["services"]);
    expect(retrieveClinicFacts(facts,[[1,0],[0,1]],[-1,-1])).toEqual([]);
  });
  test("public collection uses current hours and contains no patient records or unprovided fees", () => {
    const facts = publicClinicFacts([{label:"Morning",start:"09:00",end:"11:00"}],[{full_name:"Dr Damle",specialty:"Dermatologist"}]);
    expect(facts.find(f=>f.id==="hours")?.text).toContain("9:00");
    expect(facts.find(f=>f.id==="doctors")?.text).toContain("Dr Damle");
    expect(facts.map(f=>f.id)).toEqual(["clinic","hours","services","doctors","booking"]);
    expect(facts.map(f=>f.text).join(" ")).not.toContain("₹");
  });
  test("accepts only supported answers citing retrieved sources", () => {
    const facts = [{ id:"services",title:"Services",text:"Acne treatment" }];
    expect(validateGroundedAnswer({answer:"Acne treatment is listed.",supported:true,sourceIds:["services"]},facts)?.sources).toEqual(["Services"]);
    expect(validateGroundedAnswer({answer:"A fee is 500.",supported:true,sourceIds:["fees"]},facts)).toBeNull();
    expect(validateGroundedAnswer({answer:"Not known",supported:false,sourceIds:["services"]},facts)).toBeNull();
    expect(validateGroundedAnswer({answer:"No sources",supported:true,sourceIds:[]},facts)).toBeNull();
  });
  test("missing information hands over in each requested language", () => {
    expect(clinicHandoff("en")).toContain("clinic team");
    expect(clinicHandoff("hi")).toContain("क्लिनिक टीम");
    expect(clinicHandoff("mr")).toContain("क्लिनिक टीम");
  });
});
