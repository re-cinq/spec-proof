import { describe, expect, it } from "vitest";
import {
  callText,
  differs,
  didNotLoad,
  factNotLeftOut,
  factsNotRead,
  factSometimesRead,
  forbiddenStepChanged,
  forbiddenStepsGone,
  leftOutUnknown,
  leftOutUnused,
  leftOutWithoutReason,
  everyCallRefused,
  noCallsLeftOut,
  maudeRequired,
  operatorThrew,
  literal,
  nameOf,
  nearest,
  noInputs,
  noReader,
  noStart,
  notAsked,
  nothingRead,
  notAFunction,
  parametersUnreadable,
  parameterAmbiguous,
  parameterWithoutValue,
  placeholder,
  readerNotAList,
  readerNotAnObject,
  readerUnknownName,
  requestUnknown,
  resultMismatch,
  ruleNeverFires,
  ruleNotLeftOut,
  ruleWithoutFunction,
  ruleParameterUnknown,
  ruleParametersUnreadable,
  startMismatch,
  startParameterUnknown,
  startParametersUnreadable,
  startThrew,
  stateMismatch,
  stepNotCompared,
  stepThrew,
  unknownKey,
  wrongArity,
} from "./messages.js";

describe("literal", () => {
  it('writes the string anna as "anna"', () => {
    expect(literal("anna")).toEqual('"anna"');
  });

  it("writes the number 3 and the boolean false bare", () => {
    expect([literal(3), literal(false)]).toEqual(["3", "false"]);
  });

  it('writes a list of anna and ben as ["anna", "ben"]', () => {
    expect(literal(["anna", "ben"])).toEqual('["anna", "ben"]');
  });

  it('writes a nested object as { book: [{ heldFor: "ben" }] }', () => {
    expect(literal({ book: [{ heldFor: "ben" }] })).toEqual('{ book: [{ heldFor: "ben" }] }');
  });

  it("writes an empty object and an empty list as {} and []", () => {
    expect([literal({}), literal([])]).toEqual(["{}", "[]"]);
  });

  it('quotes the key "_+_" since it cannot be typed bare', () => {
    expect(literal({ "_+_": [1, 2] })).toEqual('{ "_+_": [1, 2] }');
  });

  it('writes a function as "a function" and not as its source', () => {
    expect(literal([() => "anna"])).toEqual("[a function]");
  });
});

describe("nameOf", () => {
  const borrowBook = (member: string): string => member;

  it("names the function borrowBook borrowBook", () => {
    expect(nameOf(borrowBook, "member-borrows")).toEqual("borrowBook");
  });

  it('calls an arrow without a name the function for "member-borrows"', () => {
    expect(nameOf([(member: string) => member][0], "member-borrows")).toEqual('the function for "member-borrows"');
  });

  it("calls an arrow named by its hyphenated key the function for that key", () => {
    const table = { "member-borrows": (member: string) => member };

    expect(nameOf(table["member-borrows"], "member-borrows")).toEqual('the function for "member-borrows"');
  });

  it('calls an arrow under the key start the function for "start"', () => {
    const table = { start: (members: string[]) => members };

    expect(nameOf(table.start, "start")).toEqual('the function for "start"');
  });

  it("names the function lend lend when the key is lend too", () => {
    const lend = (member: string): string => member;

    expect(nameOf(lend, "lend")).toEqual("lend");
  });

  it("names a bound borrowBook borrowBook", () => {
    expect(nameOf(borrowBook.bind(undefined), "member-borrows")).toEqual("borrowBook");
  });
});

describe("nameOf the reader", () => {
  it('calls an arrow under the key "the reader" the function that reads the state', () => {
    expect(nameOf([() => ({})][0], "the reader")).toEqual("the function that reads the state");
  });
});

describe("callText", () => {
  it('writes borrowBook("anna") for the function borrowBook', () => {
    expect(callText("borrowBook", ["anna"])).toEqual('borrowBook("anna")');
  });

  it('writes the function for "member-borrows" with ("anna") for an unnamed function', () => {
    expect(callText('the function for "member-borrows"', ["anna"])).toEqual('the function for "member-borrows" with ("anna")');
  });
});

describe("nearest", () => {
  it('finds "member-borrows" for "member-borows"', () => {
    expect(nearest("member-borows", ["member-returns", "member-borrows"])).toEqual("member-borrows");
  });

  it('finds "lent" and not "give" for "lend"', () => {
    expect(nearest("lend", ["give", "lent"])).toEqual("lent");
  });

  it('finds "bend" and not "abcd" for "abed"', () => {
    expect(nearest("abed", ["dabe", "abet"])).toEqual("abet");
  });

  it('finds "collects" and not "lectsxyz" for "colects"', () => {
    expect(nearest("colects", ["xyzcole", "collects"])).toEqual("collects");
  });

  it("finds nothing among no names", () => {
    expect(nearest("lend", [])).toEqual(undefined);
  });
});

describe("unknownKey", () => {
  it('suggests "member-borrows" for the key "member-borows"', () => {
    expect(unknownKey("member-borows", "LIBRARY-SETTLED-CHECK", ["member-borrows", "lend"])).toEqual(
      '"member-borows" is not a rule or an operator of the model LIBRARY-SETTLED-CHECK.\nThe nearest name is "member-borrows". Run "spec-proof steps" to list all of them.',
    );
  });

  it('says the model EMPTY has no names when the key is "lend"', () => {
    expect(unknownKey("lend", "EMPTY", [])).toEqual(
      '"lend" is not a rule or an operator of the model EMPTY.\nThe model has no rule and no operator that a table can name.\nCheck the module name you gave to testModel.',
    );
  });
});

describe("ruleParameterUnknown", () => {
  it('asks to rename the parameter "who" of reserveBook to member or other', () => {
    expect(ruleParameterUnknown("reserveBook", "who", "member-reserves", { MEMBER: "ben", OTHER: "anna" })).toEqual(
      'reserveBook has a parameter "who".\nThe rule "member-reserves" offers these values: MEMBER ("ben"), OTHER ("anna").\nRename the parameter to member or other, or wrap the function: (member) => reserveBook(member).',
    );
  });

  it('asks for no parameters when the rule "library-closes" offers no values', () => {
    expect(ruleParameterUnknown("closeLibrary", "who", "library-closes", {})).toEqual(
      'closeLibrary has a parameter "who".\nThe rule "library-closes" offers no values.\nRemove the parameter, or wrap the function: () => closeLibrary().',
    );
  });

  it('starts with a capital and wraps yourFunction for the arrow of "member-borrows"', () => {
    expect(ruleParameterUnknown('the function for "member-borrows"', "who", "member-borrows", { MEMBER: "anna" })).toEqual(
      'The function for "member-borrows" has a parameter "who".\nThe rule "member-borrows" offers these values: MEMBER ("anna").\nRename the parameter to member, or wrap the function: (member) => yourFunction(member).',
    );
  });
});

describe("ruleParameterUnknown with several parameters", () => {
  it("wraps reserveBook with member and other when the function takes 2 parameters", () => {
    expect(ruleParameterUnknown("reserveBook", "who", "member-reserves", { MEMBER: "ben", OTHER: "anna" }, 2)).toEqual(
      'reserveBook has a parameter "who".\nThe rule "member-reserves" offers these values: MEMBER ("ben"), OTHER ("anna").\nRename the parameter to member or other, or wrap the function: (member, other) => reserveBook(member, other).',
    );
  });

  it("wraps borrowBook with member only when it takes 3 parameters and the rule offers MEMBER", () => {
    expect(ruleParameterUnknown("borrowBook", "who", "member-borrows", { MEMBER: "anna" }, 3)).toEqual(
      'borrowBook has a parameter "who".\nThe rule "member-borrows" offers these values: MEMBER ("anna").\nRename the parameter to member, or wrap the function: (member) => borrowBook(member).',
    );
  });
});

describe("startParameterUnknown", () => {
  it('asks to rename the parameter "people" of openLibrary to members or book', () => {
    expect(startParameterUnknown("openLibrary", "people", { member: ["anna", "ben"], book: ["onShelf"] })).toEqual(
      'openLibrary has a parameter "people".\nThe start state of the model has these facts: member (["anna", "ben"]), book (["onShelf"]).\nRename the parameter to members or book, or wrap the function: (members) => openLibrary(members).',
    );
  });

  it('asks for no parameters when the start state has no facts and openLibrary takes "people"', () => {
    expect(startParameterUnknown("openLibrary", "people", {})).toEqual(
      'openLibrary has a parameter "people".\nThe start state of the model has no facts.\nRemove the parameter, or wrap the function: () => openLibrary().',
    );
  });
});

describe("ruleParametersUnreadable", () => {
  it("asks to wrap borrowBook as borrowBook({ member }) when the first parameter is destructured", () => {
    expect(ruleParametersUnreadable("borrowBook", "the first one is destructured", "member-borrows", ["MEMBER"])).toEqual(
      'The parameters of borrowBook cannot be matched by name, because the first one is destructured.\nThe rule "member-borrows" offers these values: MEMBER.\nWrap the function: (member) => borrowBook({ member }).',
    );
  });

  it("asks to wrap reserveBook as reserveBook(member, { other }) when the second parameter is destructured", () => {
    expect(ruleParametersUnreadable("reserveBook", "the second one is destructured", "member-reserves", ["MEMBER", "OTHER"])).toEqual(
      'The parameters of reserveBook cannot be matched by name, because the second one is destructured.\nThe rule "member-reserves" offers these values: MEMBER, OTHER.\nWrap the function: (member, other) => reserveBook(member, { other }).',
    );
  });

  it("asks to wrap borrowBook as borrowBook(member) when the first parameter has a default value", () => {
    expect(ruleParametersUnreadable("borrowBook", "the first one has a default value", "member-borrows", ["MEMBER"])).toEqual(
      'The parameters of borrowBook cannot be matched by name, because the first one has a default value.\nThe rule "member-borrows" offers these values: MEMBER.\nWrap the function: (member) => borrowBook(member).',
    );
  });

  it('asks for an arrow without parameters when the rule "library-closes" offers no values', () => {
    expect(ruleParametersUnreadable("closeLibrary", "it is a bound or a built-in function", "library-closes", [])).toEqual(
      'The parameters of closeLibrary cannot be matched by name, because it is a bound or a built-in function.\nThe rule "library-closes" offers no values.\nWrap the function: () => closeLibrary().',
    );
  });
});

describe("startParametersUnreadable", () => {
  it("asks to wrap openLibrary as openLibrary({ members }) when the first parameter is destructured", () => {
    expect(startParametersUnreadable("openLibrary", "the first one is destructured", { member: ["anna", "ben"], book: ["onShelf"] })).toEqual(
      'The parameters of openLibrary cannot be matched by name, because the first one is destructured.\nThe start state of the model has these facts: member (["anna", "ben"]), book (["onShelf"]).\nWrap the function: (members) => openLibrary({ members }).',
    );
  });
});

describe("parametersUnreadable", () => {
  it("lists MEMBER and suggests an arrow for the rest parameter of borrowBook", () => {
    expect(parametersUnreadable("borrowBook", "the first one is a rest parameter", ["MEMBER"])).toEqual(
      "The parameters of borrowBook cannot be matched by name, because the first one is a rest parameter.\nThe model offers these values here: MEMBER.\nWrap the function: (member) => borrowBook(member).",
    );
  });
});

describe("wrongArity", () => {
  it('asks for 2 arguments when lend takes 1 and the operator "lend" takes a Member and a state', () => {
    expect(wrongArity("lend", 1, "lend", ["Member", "Soup"])).toEqual(
      'lend takes 1 argument.\nThe operator "lend" of the model takes 2: a Member and a state.\nGive a function of 2 arguments, in that order.',
    );
  });

  it('asks for 1 argument when lend takes 2 arguments and the operator "giveBack" takes an Item', () => {
    expect(wrongArity("lend", 2, "giveBack", ["Item"])).toEqual(
      'lend takes 2 arguments.\nThe operator "giveBack" of the model takes 1: an Item.\nGive a function of 1 argument.',
    );
  });

  it("lists a Member, a Nat and a state for an operator of 3 arguments", () => {
    expect(wrongArity('the function for "lend"', 0, "lend", ["Member", "Nat", "State"])).toEqual(
      'The function for "lend" takes 0 arguments.\nThe operator "lend" of the model takes 3: a Member, a Nat and a state.\nGive a function of 3 arguments, in that order.',
    );
  });
});

describe("noStart", () => {
  it('lists the facts member and book and asks for a "start" function', () => {
    expect(noStart(["member", "book"])).toEqual(
      'The table tests the rules of the model and has no "start" function.\nThe start state of the model has these facts: member, book.\nAdd start: a function that puts your system into that state.',
    );
  });

  it("says the start state has no facts when the list is empty", () => {
    expect(noStart([])).toEqual(
      'The table tests the rules of the model and has no "start" function.\nThe start state of the model has no facts.\nAdd start: a function that puts your system into that state.',
    );
  });
});

describe("noReader", () => {
  it("lists the facts member and book and asks for a third argument", () => {
    expect(noReader(["member", "book"])).toEqual(
      "The table tests the rules of the model, and no function to read the state was given.\nThe model keeps these facts: member, book.\nGive a third argument to testModel: a function that returns the facts your system holds, each as a list.",
    );
  });

  it("says the model keeps no facts when the list is empty", () => {
    expect(noReader([])).toEqual(
      "The table tests the rules of the model, and no function to read the state was given.\nThe model keeps no facts.\nGive a third argument to testModel: a function that returns the facts your system holds, each as a list.",
    );
  });
});

describe("notAFunction", () => {
  it('says the entry "member-borrows" is undefined and asks to check the import', () => {
    expect(notAFunction("member-borrows", undefined)).toEqual(
      'The entry "member-borrows" is undefined, and a function is needed.\nCheck the import of the function you meant to put there.',
    );
  });

  it('says the entry "member-borrows" is 42 and asks to put a function there', () => {
    expect(notAFunction("member-borrows", 42)).toEqual(
      'The entry "member-borrows" is 42, and a function is needed.\nPut a function of your project there.',
    );
  });
});

describe("noInputs", () => {
  it('asks to leave out the operator "lend" which takes a Member and a state', () => {
    expect(noInputs("lend", ["Member", "Soup"])).toEqual(
      'The model can list no inputs for the operator "lend", which takes a Member and a state.\nInputs come from the states the model reaches and from the constants of each sort.\nLeave this operator out of the table, or give the missing sort a constant in the model.',
    );
  });
});

describe("readerUnknownName", () => {
  it('asks to rename the key "books" of readLibrary to book', () => {
    expect(readerUnknownName("readLibrary", "books", ["member", "book", "reserved"])).toEqual(
      'readLibrary returned "books".\nThe facts of the model are: member, book, reserved.\nRename the key to book.',
    );
  });

  it('asks to remove the key "books" when the model has no facts', () => {
    expect(readerUnknownName("readLibrary", "books", [])).toEqual('readLibrary returned "books".\nThe model has no facts.\nRemove that key.');
  });

  it("starts with a capital for the function that reads the state", () => {
    expect(readerUnknownName("the function that reads the state", "books", ["book"])).toEqual(
      'The function that reads the state returned "books".\nThe facts of the model are: book.\nRename the key to book.',
    );
  });
});

describe("readerNotAList", () => {
  it('asks to return book: ["onShelf"] when readLibrary returns book: "onShelf"', () => {
    expect(readerNotAList("readLibrary", "book", "onShelf")).toEqual(
      'readLibrary returned book: "onShelf", and a list is needed, since a fact can occur several times.\nReturn book: ["onShelf"].',
    );
  });

  it("asks to return book: [] when readLibrary returns no value for book", () => {
    expect(readerNotAList("readLibrary", "book", undefined)).toEqual(
      "readLibrary returned nothing for book, and a list is needed, since a fact can occur several times.\nReturn book: [] when there is none.",
    );
  });

  it("asks to return book: [] when readLibrary returns book: null", () => {
    expect(readerNotAList("readLibrary", "book", null)).toEqual(
      "readLibrary returned book: null, and a list is needed, since a fact can occur several times.\nReturn book: [] when there is none.",
    );
  });
});

describe("readerNotAnObject", () => {
  it('says readLibrary returned ["anna"] and an object is needed', () => {
    expect(readerNotAnObject("readLibrary", ["anna"])).toEqual(
      'readLibrary returned ["anna"], and an object is needed.\nReturn one key for each fact of the model, each holding a list.',
    );
  });

  it("says readLibrary returned nothing when it returns undefined", () => {
    expect(readerNotAnObject("readLibrary", undefined)).toEqual(
      "readLibrary returned nothing, and an object is needed.\nReturn one key for each fact of the model, each holding a list.",
    );
  });
});

describe("stepThrew", () => {
  it('says returnBook("anna") threw in step 3 of 3', () => {
    expect(stepThrew('returnBook("anna")', 3, 3, "anna borrows, ben reserves, anna returns")).toEqual(
      'returnBook("anna") threw in step 3 of 3: anna borrows, ben reserves, anna returns.\nThe model allows this step, so the code must not refuse it.',
    );
  });
});

describe("startThrew", () => {
  it('says openLibrary(["anna"]) threw and must accept the start state', () => {
    expect(startThrew('openLibrary(["anna"])')).toEqual(
      'openLibrary(["anna"]) threw while putting the system into the start state of the model.\nEvery step begins in that state, so the start function must not refuse it.',
    );
  });
});

describe("stepThrew for an unnamed function", () => {
  it('starts with a capital for the function for "member-borrows"', () => {
    expect(stepThrew('the function for "member-borrows" with ("anna")', 1, 1, "member-borrows(anna)")).toEqual(
      'The function for "member-borrows" with ("anna") threw in step 1 of 1: member-borrows(anna).\nThe model allows this step, so the code must not refuse it.',
    );
  });
});

describe("operatorThrew", () => {
  it('says lend("anna") threw although the model defines a result', () => {
    expect(operatorThrew('lend("anna")')).toEqual(
      'lend("anna") threw.\nThe model defines a result for these arguments.\nMake the function return that result without throwing.',
    );
  });
});

describe("factsNotRead", () => {
  it("asks readLibrary to return refused", () => {
    expect(factsNotRead("readLibrary", ["member", "book", "refused"], ["refused"])).toEqual(
      "readLibrary does not return: refused.\nThe facts of the model are: member, book, refused.\nReturn refused from readLibrary, as a list, so that every step compares it.\nOr say why the code does not hold it: leftOut: { facts: { refused: \"<why>\" } }.",
    );
  });

  it("starts with a capital and asks for book and refused from the function that reads the state", () => {
    expect(factsNotRead("the function that reads the state", ["book", "refused"], ["book", "refused"])).toEqual(
      "The function that reads the state does not return: book and refused.\nThe facts of the model are: book, refused.\nReturn book and refused from the function that reads the state, as lists, so that every step compares them.\nOr say why the code does not hold them: leftOut: { facts: { book: \"<why>\", refused: \"<why>\" } }.",
    );
  });
});

describe("factSometimesRead", () => {
  it("says read returns reserved after some starts only and asks for it after every start or none", () => {
    expect(factSometimesRead("read", "reserved")).toEqual(
      "read returns reserved after some starts and not after others.\nReturn it after every start, as an empty list when there is none, or after no start and name it in leftOut.facts.",
    );
  });

  it("opens with The function that reads the state for a reader without a name", () => {
    expect(factSometimesRead("the function that reads the state", "reserved").split("\n")[0]).toEqual(
      "The function that reads the state returns reserved after some starts and not after others.",
    );
  });
});

describe("stepNotCompared", () => {
  it("asks readLibrary to return refused, the one fact the step changes", () => {
    expect(stepNotCompared("readLibrary", ["refused"])).toEqual(
      "readLibrary returns none of the facts this step changes: refused.\nThe step would pass whatever the code did. Return it from readLibrary, as a list, so that this step is compared.",
    );
  });

  it("asks for one of book and reserved when the step changes both", () => {
    expect(stepNotCompared("readLibrary", ["book", "reserved"])).toEqual(
      "readLibrary returns none of the facts this step changes: book, reserved.\nThe step would pass whatever the code did. Return one of them from readLibrary, as a list, so that this step is compared.",
    );
  });
});

describe("notAsked", () => {
  it("names the 3 calls of dish-served that are not tried and the request ordered", () => {
    expect(notAsked("dish-served", 3, ["ordered"])).toEqual("3 calls of dish-served are not tried: nothing asked for them (ordered)");
  });

  it("says 1 call is not tried, in the singular", () => {
    expect(notAsked("dish-served", 1, ["ordered", "booked"])).toEqual("1 call of dish-served is not tried: nothing asked for it (ordered, booked)");
  });
});

describe("requestUnknown", () => {
  it("says orderd is no fact and lists ordered and served", () => {
    expect(requestUnknown("orderd", ["ordered", "served"])).toEqual('"orderd" is given as a request and is no fact of the model.\nThe facts of the model are: ordered, served.');
  });
});

describe("maudeRequired", () => {
  it("asks to set MAUDE when /nonexistent did not start", () => {
    expect(maudeRequired("/nonexistent")).toEqual(
      "spec-proof is required here and Maude did not start (/nonexistent).\nSPEC_PROOF_REQUIRED=1 turns the skipped tests into this failure.\nSet MAUDE to the Maude binary.",
    );
  });
});

describe("didNotLoad", () => {
  it("lists the warning of Maude between the module and the advice to lint", () => {
    expect(didNotLoad("BROKEN-CHECK", ['Warning: "broken.maude", line 5: bad token Membre.'])).toEqual(
      'The model BROKEN-CHECK did not load.\nWarning: "broken.maude", line 5: bad token Membre.\nRun "spec-proof lint --load" on it first.',
    );
  });

  it("says Maude printed no warning when there is none", () => {
    expect(didNotLoad("EMPTY-CHECK", [])).toEqual(
      'The model EMPTY-CHECK did not load.\nMaude printed no warning; check that the module name is the one in the check file.\nRun "spec-proof lint --load" on it first.',
    );
  });
});

describe("placeholder", () => {
  it('says the function for "member-borrows" is still the generated placeholder', () => {
    expect(placeholder("member-borrows")).toEqual('the function for "member-borrows" is still the generated placeholder');
  });
});

describe("differs", () => {
  it("finds no difference when anna and ben are listed in another order", () => {
    expect(differs({ member: ["anna", "ben"] }, { member: ["ben", "anna"] })).toEqual(false);
  });

  it("finds a difference when anna is listed twice by the code and once by the model", () => {
    expect(differs({ member: ["anna"] }, { member: ["anna", "anna"] })).toEqual(true);
  });

  it("ignores the fact book that the code did not return", () => {
    expect(differs({ member: ["anna"], book: ["onShelf"] }, { member: ["anna"] })).toEqual(false);
  });
});

const returning = {
  call: 'returnBook("anna")',
  step: 3,
  of: 3,
  told: "anna borrows, ben reserves, anna returns",
  rule: "member-returns",
  where: "reservations/spec.maude, line 41",
};

describe("stateMismatch", () => {
  it('shows book as [{ heldFor: "ben" }] against ["onShelf"] and member and reserved as the same', () => {
    expect(
      stateMismatch(
        returning,
        { member: ["anna"], book: [{ heldFor: "ben" }], reserved: ["ben"] },
        { member: ["anna"], book: ["onShelf"], reserved: ["ben"] },
      ),
    ).toEqual(
      [
        'after returnBook("anna"), in step 3 of 3: anna borrows, ben reserves, anna returns',
        "",
        "  book",
        '    the model expects   [{ heldFor: "ben" }]',
        '    the code has        ["onShelf"]',
        "",
        "  member and reserved are the same on both sides.",
        '  The model\'s rule for this step is "member-returns", in reservations/spec.maude, line 41.',
      ].join("\n"),
    );
  });

  it("shows both book and reserved when both differ and member as the same", () => {
    expect(stateMismatch(returning, { member: ["anna"], book: ["onShelf"], reserved: ["ben"] }, { member: ["anna"], book: ["lost"], reserved: [] })).toEqual(
      [
        'after returnBook("anna"), in step 3 of 3: anna borrows, ben reserves, anna returns',
        "",
        "  book",
        '    the model expects   ["onShelf"]',
        '    the code has        ["lost"]',
        "",
        "  reserved",
        '    the model expects   ["ben"]',
        "    the code has        []",
        "",
        "  member is the same on both sides.",
        '  The model\'s rule for this step is "member-returns", in reservations/spec.maude, line 41.',
      ].join("\n"),
    );
  });

  it("shows the model side of passedOver as [] and no same line when nothing is the same", () => {
    expect(stateMismatch({ ...returning, where: "" }, {}, { passedOver: ["ben"] })).toEqual(
      [
        'after returnBook("anna"), in step 3 of 3: anna borrows, ben reserves, anna returns',
        "",
        "  passedOver",
        "    the model expects   []",
        '    the code has        ["ben"]',
        "",
        '  The model\'s rule for this step is "member-returns".',
      ].join("\n"),
    );
  });
});

describe("startMismatch", () => {
  it('shows member as ["anna"] against [] and asks to change the start function', () => {
    expect(startMismatch('openLibrary(["anna"])', { member: ["anna"], book: ["onShelf"] }, { member: [], book: ["onShelf"] })).toEqual(
      [
        'after openLibrary(["anna"]) the code must be in the start state of the model',
        "",
        "  member",
        '    the model starts with   ["anna"]',
        `    ${"the code has".padEnd(24)}[]`,
        "",
        "  book is the same on both sides.",
        "  Change the start function so that it leaves exactly the state of the model.",
      ].join("\n"),
    );
  });
});

describe("resultMismatch", () => {
  it('shows that lend("anna") returned nothing where the model expects { book: ["onShelf"] }', () => {
    expect(resultMismatch('lend("anna")', { book: ["onShelf"] }, undefined)).toEqual(
      [
        'lend("anna") returned another value than the model reduces it to',
        "",
        '    the model expects   { book: ["onShelf"] }',
        "    the code returned   nothing",
        "",
        "  Make the function return what the model expects.",
      ].join("\n"),
    );
  });
});

describe("ruleNeverFires", () => {
  it('says "member-renews" never fires and asks to remove the entry', () => {
    expect(ruleNeverFires("member-renews", "DORMANT-CHECK")).toEqual(
      '"member-renews" is a rule of the model DORMANT-CHECK, and it never fires from a start.\nNo step of the model uses it, so nothing can be tested for it.\nRemove the entry "member-renews" from the table, or change the model so that the rule can fire.',
    );
  });
});

describe("a fact named constructor", () => {
  it('differs when the code has ["anna"] and the model has no constructor fact', () => {
    expect(differs({}, { constructor: ["anna"] })).toEqual(true);
  });

  it('shows the model side of constructor as [] against ["anna"]', () => {
    expect(startMismatch("open()", {}, { constructor: ["anna"] }).split("\n").slice(2, 5)).toEqual([
      "  constructor",
      "    the model starts with   []",
      '    the code has            ["anna"]',
    ]);
  });
});

describe("nothingRead", () => {
  it("says that readNothing returns none of member and book", () => {
    expect(nothingRead("readNothing", ["member", "book"])).toEqual(
      "readNothing returns none of the facts of the model, so nothing would be compared.\nThe facts of the model are: member, book.\nReturn member and book from readNothing, each as a list.",
    );
  });
});

describe("parameterWithoutValue", () => {
  it('says that reserveFor has a parameter "who" and that MEMBER and OTHER are offered', () => {
    expect(parameterWithoutValue("reserveFor", "who", ["MEMBER", "OTHER"])).toEqual(
      'reserveFor has a parameter "who", and this step has no value for it.\nThe model offers here: MEMBER, OTHER.\nRename the parameter to member or other in reserveFor.',
    );
  });

  it('says to remove the parameter "who" when the model offers no values', () => {
    expect(parameterWithoutValue("reserveFor", "who", [])).toEqual(
      'reserveFor has a parameter "who", and this step has no value for it.\nThe model offers no values here.\nRemove the parameter "who" from reserveFor.',
    );
  });
});

describe("parameterAmbiguous", () => {
  it("names reserveFor, memberid and the competing names memberID and memberId", () => {
    expect(parameterAmbiguous("reserveFor", "memberid", ["memberID", "memberId"])).toEqual(
      'reserveFor has a parameter "memberid", which fits more than one name of the model.\nThe model offers memberID and memberId, which read the same without case, "_" and "-".\nWrap the function so that it names one exactly, (memberID) => reserveFor(memberID), or rename one of them in the model.',
    );
  });
});

describe("ruleParameterUnknown with a primed variable", () => {
  it("suggests member or memberPrime for the variables MEMBER and MEMBER'", () => {
    expect(ruleParameterUnknown("borrowBook", "who", "member-passes", { MEMBER: "anna", "MEMBER'": "ben" })).toEqual(
      'borrowBook has a parameter "who".\nThe rule "member-passes" offers these values: MEMBER ("anna"), MEMBER\' ("ben").\nRename the parameter to member or memberPrime, or wrap the function: (member) => borrowBook(member).',
    );
  });
});

describe("forbiddenStepChanged", () => {
  it('shows book before the call as [{ lentTo: "anna" }] against [{ lentTo: "ben" }] after borrowBook("ben")', () => {
    expect(
      forbiddenStepChanged(
        { call: 'borrowBook("ben")', step: "member-borrows(ben)", after: "member-borrows(anna)" },
        { member: ["anna", "ben"], book: [{ lentTo: "anna" }] },
        { member: ["anna", "ben"], book: [{ lentTo: "ben" }] },
      ),
    ).toEqual(
      [
        'borrowBook("ben") changed the state where the model forbids it, after: member-borrows(anna)',
        "",
        "  book",
        '    before the call   [{ lentTo: "anna" }]',
        '    the code has      [{ lentTo: "ben" }]',
        "",
        "  member is the same on both sides.",
        "  The model has no step member-borrows(ben) from this state, so the code must refuse the call and leave the state as it was.",
      ].join("\n"),
    );
  });

  it("says in the start state when no step came before", () => {
    expect(forbiddenStepChanged({ call: "pressClose()", step: "door-closes()", after: "" }, { door: ["closed"] }, { door: ["open"] }).split("\n")[0]).toEqual(
      "pressClose() changed the state where the model forbids it, in the start state",
    );
  });
});

describe("ruleWithoutFunction", () => {
  it("says member-reserves fires and asks for a function or a reason in leftOut.rules", () => {
    expect(ruleWithoutFunction("member-reserves", "LIBRARY-SETTLED-CHECK")).toEqual(
      'The rule "member-reserves" fires in the model LIBRARY-SETTLED-CHECK, and the table has no function for it.\nGive a function that does this step, or say why there is none: leftOut: { rules: { "member-reserves": "<why>" } }.',
    );
  });
});

describe("factNotLeftOut", () => {
  it("says readLibrary returns refused and asks to remove it from leftOut.facts", () => {
    expect(factNotLeftOut("readLibrary", "refused")).toEqual("readLibrary returns refused, which leftOut.facts says it leaves out.\nRemove refused from leftOut.facts.");
  });
});

describe("leftOutUnknown", () => {
  it("says refusd is no fact and names refused as the nearest", () => {
    expect(leftOutUnknown("facts", "refusd", ["member", "refused"])).toEqual('"refusd" is left out in leftOut.facts and is no fact of the model.\nThe nearest name is "refused".');
  });

  it("says the model has no facts for refusd when no fact is known", () => {
    expect(leftOutUnknown("facts", "refusd", [])).toEqual('"refusd" is left out in leftOut.facts and is no fact of the model.\nThe model has no facts.');
  });

  it("says member-borows is no rule for leftOut.rules", () => {
    expect(leftOutUnknown("rules", "member-borows", ["member-borrows"])).toEqual(
      '"member-borows" is left out in leftOut.rules and is no rule of the model.\nThe nearest name is "member-borrows".',
    );
  });

  it("says member-borows is no rule for leftOut.forbiddenCalls", () => {
    expect(leftOutUnknown("forbiddenCalls", "member-borows", ["member-borrows"])).toEqual(
      '"member-borows" is left out in leftOut.forbiddenCalls and is no rule of the model.\nThe nearest name is "member-borrows".',
    );
  });
});

describe("leftOutWithoutReason", () => {
  it("says leftOut.facts.refused gives no reason", () => {
    expect(leftOutWithoutReason("facts", "refused")).toEqual(
      "leftOut.facts.refused gives no reason.\nSay why the code cannot be compared here; a model and a code that disagree are no reason: one of them is wrong.",
    );
  });
});

describe("ruleNotLeftOut", () => {
  it("says member-reserves has a function and is left out", () => {
    expect(ruleNotLeftOut("member-reserves")).toEqual('The table has a function for "member-reserves", and leftOut.rules says it is left out.\nRemove one of the two.');
  });
});

describe("noCallsLeftOut", () => {
  it("says the model forbids no call of door-opens", () => {
    expect(noCallsLeftOut("door-opens")).toEqual(
      'The model forbids no call of "door-opens" that this table could try, so there is nothing to leave out.\nRemove "door-opens" from leftOut.forbiddenCalls.',
    );
  });
});

describe("everyCallRefused", () => {
  it("says the code refuses every forbidden call of door-opens", () => {
    expect(everyCallRefused("door-opens")).toEqual(
      'The code refuses every call of "door-opens" that the model forbids, so the two agree and there is nothing to leave out.\nRemove "door-opens" from leftOut.forbiddenCalls.',
    );
  });
});

describe("leftOutUnused", () => {
  it("says leftOut.rules.member-borrows leaves nothing out, since this table tests no rule", () => {
    expect(leftOutUnused("rules", "member-borrows")).toEqual("leftOut.rules.member-borrows leaves nothing out, since this table tests no rule.\nRemove it.");
  });
});

describe("forbiddenStepsGone", () => {
  it("says forbiddenSteps: false is no longer read and shows leftOut.forbiddenCalls", () => {
    expect(forbiddenStepsGone).toEqual(
      'forbiddenSteps: false is no longer read.\nName each rule whose forbidden calls the code lets through, with the reason: leftOut: { forbiddenCalls: { "<rule>": "<why>" } }.',
    );
  });
});
