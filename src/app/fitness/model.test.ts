import {emptyJournal,emptyDay,totals,validateJournal,localDate} from "./model";
it("distinguishes known and unknown protein",()=>{
 const day=emptyDay();day.meals=[{id:"a",name:"Test",kcal:300,protein:null,estimated:true},{id:"b",name:"Test2",kcal:100,protein:10,estimated:false}];
 expect(totals(day)).toEqual({kcal:400,protein:10,missingProtein:1});
 expect(validateJournal({schema:1,days:{"2027-01-01":day}}).days["2027-01-01"]).toEqual(day);
 day.meals[0].kcal=-1;expect(()=>validateJournal({schema:1,days:{"2027-01-01":day}})).toThrow();
 expect(validateJournal(emptyJournal())).toEqual(emptyJournal());
});
it("uses Zurich date",()=>expect(localDate(new Date("2027-01-01T23:55:00Z"))).toBe("2027-01-02"));
