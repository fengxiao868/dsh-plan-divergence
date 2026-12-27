"use strict";
(() => {
  // src/dsh-plugin/client/content.js
  var EXAMPLE_BRIEF_ZH = [
    "# \u539F\u521B\u6E38\u620F\u73A9\u6CD5\u8BBE\u8BA1\uFF1A2\u20134 \u4EBA\u77ED\u5C40\u5408\u4F5C\u6E38\u620F\uFF088 \u5468\u7070\u76D2\u5782\u76F4\u5207\u7247\uFF09",
    "",
    "\u4E00\u4E2A\u4E24\u4EBA\u5C0F\u56E2\u961F\uFF081 \u540D\u7A0B\u5E8F\u5458 + 1 \u540D\u8BBE\u8BA1/\u7F8E\u672F\uFF09\uFF0C\u60F3\u5728 8 \u5468\u5185\u7528\u5360\u4F4D\u7F8E\u672F\u505A\u51FA\u53EF\u53CD\u590D\u73A9\u7684 2\u20134 \u4EBA\u539F\u521B\u77ED\u5C40\u5408\u4F5C\u6E38\u620F\u5782\u76F4\u5207\u7247\uFF0C\u5148\u9A8C\u8BC1\u6838\u5FC3\u73A9\u6CD5\u662F\u5426\u597D\u73A9\uFF0C\u518D\u51B3\u5B9A\u662F\u5426\u6269\u5145\u5185\u5BB9\u3002\u76EE\u6807\u5E73\u53F0 PC\uFF08\u952E\u9F20/\u624B\u67C4\uFF09\uFF0C\u4F18\u5148\u672C\u5730\u540C\u5C4F\uFF0C\u5141\u8BB8\u7B80\u5355\u623F\u95F4\u7801\u8054\u673A\uFF0C\u4F46\u4E0D\u505A\u8D26\u53F7\u3001\u5339\u914D\u3001\u6392\u884C\u699C\u6216\u5927\u578B\u5728\u7EBF\u670D\u52A1\u3002\u539F\u578B\u9884\u7B97\u4E0D\u8D85\u8FC7\u4EBA\u6C11\u5E01 2 \u4E07\u5143\u3002",
    "",
    "\u76EE\u6807\uFF1A\u7B2C\u4E00\u6B21\u63A5\u89E6\u7684\u73A9\u5BB6 60 \u79D2\u5185\u80FD\u7406\u89E3\u57FA\u672C\u64CD\u4F5C\uFF0C2 \u5206\u949F\u5185\u51FA\u73B0\u7B2C\u4E00\u6B21\u7B11\u3001\u4E89\u8BBA\u6216\u201C\u518D\u6765\u4E00\u5C40\u201D\u7684\u51B2\u52A8\uFF1B\u6BCF\u5C40\u7EA6 8\u201312 \u5206\u949F\uFF0C\u56E0\u73A9\u5BB6\u4E92\u52A8\u4EA7\u751F\u4E0D\u540C\u7684\u201C\u540D\u573A\u9762\u201D\uFF0C\u800C\u4E0D\u662F\u9760\u968F\u673A\u6570\u503C\u6216\u56FA\u5B9A\u811A\u672C\uFF1B\u6838\u5FC3\u89C4\u5219\u4E00\u53E5\u8BDD\u80FD\u8BF4\u6E05\uFF0C5 \u5C40\u5185\u4ECD\u80FD\u53D1\u73B0\u65B0\u7B56\u7565\u3001\u65B0\u5206\u5DE5\u6216\u65B0\u4F7F\u574F\u65B9\u5F0F\uFF0C\u4E0D\u9760\u5806\u5173\u5361\u4E0E\u9053\u5177\uFF1B\u4E24\u540D\u5F00\u53D1\u8005 8 \u5468\u5185\u80FD\u505A\u51FA\u81F3\u5C11 1 \u4E2A\u5B8C\u6574\u573A\u666F\u30012\u20134 \u4EBA\u5B8C\u6574\u6838\u5FC3\u5FAA\u73AF\u3001\u57FA\u7840\u80DC\u8D1F\u4E0E\u91CD\u5F00\u7684\u7070\u76D2\u5207\u7247\u3002",
    "",
    "\u786C\u7EA6\u675F\uFF1A\u539F\u521B\u73A9\u6CD5\uFF0C\u4E0D\u6362\u76AE\u300A\u80E1\u95F9\u53A8\u623F\u300B\u300APico Park\u300B\u300AAmong Us\u300B\u300A\u9E45\u9E2D\u6740\u300B\u300ALethal Company\u300B\u300A\u53CC\u4EBA\u6210\u884C\u300B\u7B49\u73B0\u6709\u6E38\u620F\uFF1B\u4E0D\u505A\u957F\u5267\u60C5\u3001\u5F00\u653E\u4E16\u754C\u3001\u88C5\u5907\u517B\u6210\u3001\u62BD\u5361\u3001\u5185\u8D2D\u3001\u5E7F\u544A\u6216\u5F3A\u5236\u6BCF\u65E5\u4EFB\u52A1\uFF1B\u4E0D\u505A\u4F9D\u8D56 3D \u5199\u5B9E\u7F8E\u672F\u3001\u52A8\u4F5C\u6355\u6349\u3001\u6D77\u91CF\u6587\u672C\u6216\u5927\u578B\u5728\u7EBF\u5339\u914D\u7684\u5185\u5BB9\uFF1B\u89C4\u5219\u5199\u6E05\u73A9\u5BB6\u52A8\u8BCD\u3001\u4F55\u65F6\u5408\u4F5C\u4E0E\u51B2\u7A81\u3001\u8F93\u8D62\u6761\u4EF6\u3001\u5355\u5C40\u5982\u4F55\u7ED3\u675F\u4E0E\u4E3A\u4F55\u4E0B\u4E00\u5C40\u4E0D\u540C\uFF1B\u4E0D\u7F16\u9020\u771F\u5B9E\u9500\u91CF\u6216\u5E02\u573A\u6570\u636E\u3002",
    "",
    "\u4EA4\u4ED8\uFF1A\u7ED9\u51FA 2\u20133 \u4E2A\u673A\u5236\u660E\u663E\u4E0D\u540C\u7684\u5B8C\u6574\u73A9\u6CD5\u65B9\u6848\u3002\u6BCF\u4E2A\u65B9\u6848\u5199\u6E05\u4E00\u53E5\u8BDD\u6838\u5FC3\u4F53\u9A8C\u3001\u73A9\u5BB6\u52A8\u8BCD\u4E0E\u6838\u5FC3\u5FAA\u73AF\u3001\u5408\u4F5C/\u51B2\u7A81\u7ED3\u6784\u3001\u4E3A\u4EC0\u4E48\u4F1A\u4EA7\u751F\u201C\u540D\u573A\u9762\u201D\u3001\u4E3A\u4EC0\u4E48\u4E0D\u5BB9\u6613\u88AB\u5F53\u6210\u6362\u76AE\u30018 \u5468\u7070\u76D2\u8303\u56F4\uFF08\u505A\u4EC0\u4E48/\u660E\u786E\u4E0D\u505A\u4EC0\u4E48\uFF09\u3001\u4E00\u5468\u5185\u5982\u4F55\u9A8C\u8BC1\u6838\u5FC3\u4E50\u8DA3\uFF08\u53EF\u89C2\u5BDF\u7684\u5931\u8D25\u5224\u636E\uFF09\u4EE5\u53CA\u6700\u5927\u98CE\u9669\u3002"
  ].join("\n");
  var EXAMPLE_BRIEF_EN = [
    "# Original game design: 2\u20134 player short-session co-op game (8-week greybox vertical slice)",
    "",
    "A two-person team (one programmer + one design/art) wants to build a replayable original 2\u20134 player short-session co-op vertical slice in 8 weeks using placeholder art, to test whether the core gameplay is fun before investing in content. Target platform: PC (keyboard/mouse or gamepad), local same-screen first, optional simple room-code online; no accounts, matchmaking, leaderboards or large online services. Prototype budget: up to CNY 20,000.",
    "",
    "Goals: first-time players understand the basics within 60 seconds and feel a first laugh, argument or \u201Cone more round\u201D impulse within 2 minutes; each round lasts 8\u201312 minutes and produces different memorable moments through player interaction rather than random numbers or fixed scripts; the core rules fit in one sentence yet five rounds still reveal new strategies, divisions of labour or playful sabotage without piling on levels or items; the two developers can ship at least one complete scene, the full 2\u20134 player core loop, win/lose and restart in 8 weeks.",
    "",
    "Hard constraints: original gameplay \u2014 do not reskin Overcooked, Pico Park, Among Us, Goose Goose Duck, Lethal Company or It Takes Two; no long narrative, open world, gear progression, gacha, microtransactions, ads or forced dailies; no reliance on realistic 3D art, motion capture, large text volume or large-scale online matchmaking; state the players\u2019 verbs, when they co-operate or compete, win/lose and round-end conditions, and why the next round differs; do not invent real sales or market data.",
    "",
    "Deliverable: 2\u20133 complete gameplay concepts with clearly different mechanics. For each, cover the one-line core experience, player verbs and core loop, co-operation/conflict structure, why memorable moments emerge, why it is not a reskin, the 8-week greybox scope (what to build / what not to build), a one-week test with observable failure criteria, and the biggest risk."
  ].join("\n");
  var EXAMPLES = {
    game: { zh: EXAMPLE_BRIEF_ZH, en: EXAMPLE_BRIEF_EN },
    product: {
      zh: [
        "# \u4EA7\u54C1 / \u670D\u52A1\u521B\u65B0\uFF1A\u4E3A\u72EC\u7ACB\u5C0F\u5E97\u505A\u96F6\u5B89\u88C5\u7684\u719F\u5BA2\u590D\u8D2D\u5DE5\u5177",
        "",
        "\u80CC\u666F\uFF1A\u793E\u533A\u91CC\u6709\u5F88\u591A 1\u20133 \u4EBA\u7684\u72EC\u7ACB\u5C0F\u5E97\uFF08\u5496\u5561\u3001\u70D8\u7119\u3001\u82B1\u5E97\uFF09\uFF0C\u8001\u677F\u4E0D\u64C5\u957F\u7528\u7CFB\u7EDF\uFF0C\u73B0\u6709\u4F1A\u5458/\u5916\u5356\u5E73\u53F0\u62BD\u6210\u9AD8\u3001\u64CD\u4F5C\u91CD\uFF0C\u719F\u5BA2\u5173\u7CFB\u4ECD\u9760\u5FAE\u4FE1\u548C\u8BB0\u5FC6\u7EF4\u6301\u3002\u76EE\u6807\u662F\u8BBE\u8BA1\u4E00\u4E2A\u8BA9\u8001\u677F\u613F\u610F\u6BCF\u5929\u7528\u3001\u719F\u5BA2\u613F\u610F\u56DE\u5934\u7684\u8F7B\u91CF\u4EA7\u54C1/\u670D\u52A1\u6982\u5FF5\uFF0C\u800C\u4E0D\u662F\u53C8\u4E00\u4E2A\u901A\u7528 CRM\u3002",
        "",
        "\u76EE\u6807\u7528\u6237\u4E0E\u7EA6\u675F\uFF1A\u4E3B\u8981\u4F7F\u7528\u8005\u662F 35\u201355 \u5C81\u7684\u5E97\u4E3B\uFF0C\u624B\u673A\u64CD\u4F5C\u3001\u6BCF\u5929\u53EA\u613F\u82B1 5 \u5206\u949F\uFF1B\u987E\u5BA2\u4E0D\u505A\u4E0B\u8F7D\u6CE8\u518C\u3002\u4E24\u4EBA\u5C0F\u56E2\u961F\uFF0C4 \u5468\u5185\u7528\u73B0\u6210\u5DE5\u5177\u548C\u5C11\u91CF\u4EE3\u7801\u505A\u51FA\u53EF\u8BD5\u70B9\u7684\u539F\u578B\uFF0C\u9884\u7B97 \u22645000 \u5143\uFF1B\u4E0D\u80FD\u4F9D\u8D56\u5237\u597D\u8BC4\u3001\u9A9A\u6270\u5F0F\u7FA4\u53D1\u3001\u865A\u5047\u6298\u6263\u6216\u5E73\u53F0\u62BD\u6210\u6A21\u5F0F\uFF1B\u4E0D\u7F16\u9020\u5E02\u573A\u89C4\u6A21\u4E0E\u8C03\u7814\u6570\u636E\u3002",
        "",
        "\u4EA4\u4ED8\uFF1A\u7ED9\u51FA 2\u20133 \u4E2A\u673A\u5236\u660E\u663E\u4E0D\u540C\u7684\u5B8C\u6574\u6982\u5FF5\u3002\u6BCF\u4E2A\u5199\u6E05\u4E00\u53E5\u8BDD\u4EF7\u503C\u4E3B\u5F20\u3001\u6838\u5FC3\u4F7F\u7528\u573A\u666F\u4E0E\u6D41\u7A0B\u3001\u5173\u952E\u89D2\u8272\u4E3A\u4EC0\u4E48\u613F\u610F\u53C2\u4E0E\u3001\u53CD\u9988\u73AF\u5982\u4F55\u81EA\u7136\u6301\u7EED\u3001\u4E0E\u5E38\u89C1\u4F1A\u5458/\u793E\u7FA4\u5DE5\u5177\u7684\u672C\u8D28\u533A\u522B\u30014 \u5468\u53EF\u9A8C\u8BC1\u7684\u6700\u5C0F\u8303\u56F4\u3001\u4E00\u5468\u5185\u5982\u4F55\u9A8C\u8BC1\u771F\u5B9E\u4F7F\u7528\u4E0E\u5931\u8D25\u5224\u636E\u3001\u6700\u5927\u98CE\u9669\u3002"
      ].join("\n"),
      en: [
        "# Product / service innovation: a zero-install repeat-customer tool for small independent shops",
        "",
        "Context: neighbourhood shops with 1\u20133 staff (caf\xE9s, bakeries, florists) are not comfortable with software; existing loyalty/delivery platforms take large fees and add friction, so regulars are still remembered through chat and memory. Design a lightweight product or service concept that shop owners will actually use every day and regulars will gladly return to \u2014 not another generic CRM.",
        "",
        "Users and constraints: the primary user is a 35\u201355-year-old owner on a phone who will give it at most 5 minutes a day; customers should not download an app or register. A two-person team must build a pilotable prototype in 4 weeks using off-the-shelf tools and light code, budget \u2264 CNY 5,000; no fake reviews, spammy group blasts, fake discounts or platform-commission model; do not invent market-size or survey data.",
        "",
        "Deliverable: 2\u20133 complete concepts with clearly different mechanics. For each, cover the one-line value proposition, core scenario and flow, why each key actor willingly takes part, how the feedback loop sustains itself, what makes it fundamentally different from common loyalty/community tools, the smallest 4-week scope, a one-week test with observable adoption and failure criteria, and the biggest risk."
      ].join("\n")
    },
    marketing: {
      zh: [
        "# \u54C1\u724C / \u8425\u9500\u6D3B\u52A8\uFF1A\u8BA9\u672C\u5730\u5E74\u8F7B\u4EBA\u91CD\u65B0\u53D1\u73B0\u72EC\u7ACB\u4E66\u5E97",
        "",
        "\u80CC\u666F\uFF1A\u4E00\u5BB6\u5F00\u4E86 8 \u5E74\u7684\u793E\u533A\u72EC\u7ACB\u4E66\u5E97\uFF0C\u719F\u5BA2\u5728\u6D41\u5931\uFF0C\u5E74\u8F7B\u4EBA\u89C9\u5F97\u201C\u901B\u4E66\u5E97\u201D\u79BB\u81EA\u5DF1\u5F88\u8FDC\u3002\u9884\u7B97\u6709\u9650\uFF0C\u4E0D\u6295\u4FE1\u606F\u6D41\u5927\u5E7F\u544A\uFF0C\u4E0D\u505A\u6253\u5361\u9001\u793C\u54C1\u8FD9\u7C7B\u4E00\u6B21\u6027\u6D3B\u52A8\u3002\u76EE\u6807\u662F\u5728 3 \u5468\u5185\u8BBE\u8BA1\u4E00\u573A\u6709\u8BB0\u5FC6\u70B9\u3001\u80FD\u81EA\u7136\u88AB\u62CD\u7167/\u8F6C\u8FF0\u3001\u5E76\u4E14\u628A\u7EBF\u4E0A\u6CE8\u610F\u529B\u5E26\u56DE\u7EBF\u4E0B\u95E8\u5E97\u7684\u6D3B\u52A8\u6216\u5185\u5BB9\u673A\u5236\u3002",
        "",
        "\u76EE\u6807\u4E0E\u7EA6\u675F\uFF1A\u53D7\u4F17\u662F 18\u201330 \u5C81\u7684\u672C\u5730\u5E74\u8F7B\u4EBA\uFF08\u5B66\u751F\u3001\u521A\u5DE5\u4F5C\u7684\u4EBA\uFF09\uFF1B\u5E0C\u671B\u6D3B\u52A8\u7ED3\u675F\u540E\u7559\u4E0B\u53EF\u590D\u7528\u7684\u5173\u7CFB\u6216\u5185\u5BB9\u8D44\u4EA7\uFF0C\u800C\u4E0D\u53EA\u662F\u70ED\u95F9\u4E00\u5929\uFF1B\u9884\u7B97 \u22648000 \u5143\uFF0C\u4E00\u4EBA\u6267\u884C\uFF1B\u4E0D\u5236\u9020\u865A\u5047\u7A00\u7F3A\u6216\u7126\u8651\uFF0C\u4E0D\u5237\u6570\u636E\uFF0C\u4E0D\u7F16\u9020\u771F\u5B9E\u6848\u4F8B\u548C\u6548\u679C\u6570\u5B57\uFF1B\u4E0D\u4F9D\u8D56\u4F4E\u4FD7\u64E6\u8FB9\u3001\u6076\u610F\u62C9\u8E29\u6216\u672A\u7ECF\u6388\u6743\u7684\u7D20\u6750\u3002",
        "",
        "\u4EA4\u4ED8\uFF1A\u7ED9\u51FA 2\u20133 \u4E2A\u673A\u5236\u660E\u663E\u4E0D\u540C\u7684\u6D3B\u52A8/\u8425\u9500\u6982\u5FF5\u3002\u6BCF\u4E2A\u5199\u6E05\u4E00\u53E5\u8BDD\u4E3B\u9898\u3001\u53C2\u4E0E\u8005\u5728\u73B0\u573A\u4E0E\u7EBF\u4E0A\u5177\u4F53\u505A\u4EC0\u4E48\u3001\u4E3A\u4EC0\u4E48\u613F\u610F\u81EA\u53D1\u53C2\u4E0E\u5E76\u544A\u8BC9\u670B\u53CB\u3001\u4F20\u64AD\u4E0E\u5230\u5E97\u4E4B\u95F4\u5982\u4F55\u5F62\u6210\u95ED\u73AF\u30013 \u5468\u5982\u4F55\u4ECE\u5C0F\u505A\u8D77\u3001\u4E00\u5468\u5185\u53EF\u89C2\u5BDF\u7684\u6700\u5C0F\u9A8C\u8BC1\u4E0E\u5931\u8D25\u5224\u636E\u3001\u6700\u5927\u98CE\u9669\u3002"
      ].join("\n"),
      en: [
        "# Brand / campaign design: helping young locals rediscover an independent bookshop",
        "",
        "Context: an 8-year-old neighbourhood bookshop is losing regulars, and young people feel bookshops are not for them. Budget is limited \u2014 no big paid media and no one-off \u201Ccheck in for a free gift\u201D stunt. Design a memorable activity or content mechanic that people naturally photograph and retell, and that turns online attention into actual visits within 3 weeks.",
        "",
        "Goals and constraints: audience is local 18\u201330-year-olds (students and early-career workers); after the campaign there should be a reusable relationship or content asset, not just one loud day; budget \u2264 CNY 8,000, run by one person; no fake scarcity or anxiety, no bought engagement, no invented cases or performance numbers, no vulgarity or unauthorized assets.",
        "",
        "Deliverable: 2\u20133 campaign concepts with clearly different mechanics. For each, cover the one-line theme, what participants actually do in-store and online, why they join and tell friends on their own, how sharing loops back to visits, how to start small within 3 weeks, a one-week minimal test with observable failure criteria, and the biggest risk."
      ].join("\n")
    },
    content: {
      zh: [
        "# \u5185\u5BB9 / \u6545\u4E8B\u521B\u610F\uFF1A\u8BB2\u7ED9\u521A\u5165\u884C\u7684\u5E74\u8F7B\u4EBA\u542C\u7684\u804C\u573A\u5C0F\u6545\u4E8B\u7CFB\u5217",
        "",
        "\u80CC\u666F\uFF1A\u60F3\u505A\u4E00\u4E2A\u9762\u5411 22\u201328 \u5C81\u804C\u573A\u65B0\u4EBA\u7684\u77ED\u89C6\u9891/\u56FE\u6587\u6545\u4E8B\u680F\u76EE\uFF0C\u6BCF\u96C6 3\u20135 \u5206\u949F\u3002\u4E0D\u505A\u8BF4\u6559\u5F0F\u7684\u6210\u529F\u5B66\uFF0C\u4E0D\u9760\u8D29\u5356\u7126\u8651\uFF0C\u4E5F\u4E0D\u505A\u60AC\u6D6E\u7684\u9738\u603B\u5267\u60C5\u3002\u5E0C\u671B\u6BCF\u96C6\u56F4\u7ED5\u4E00\u4E2A\u5177\u4F53\u7684\u5DE5\u4F5C\u77AC\u95F4\uFF0C\u8BA9\u89C2\u4F17\u770B\u5B8C\u60F3\u8F6C\u7ED9\u540C\u4E8B\u6216\u670B\u53CB\uFF0C\u5E76\u613F\u610F\u8FFD\u4E0B\u4E00\u96C6\u3002",
        "",
        "\u76EE\u6807\u4E0E\u7EA6\u675F\uFF1A\u53D7\u4F17\u662F\u521A\u5DE5\u4F5C 1\u20133 \u5E74\u3001\u5728\u56E2\u961F\u6C9F\u901A\u4E0E\u81EA\u6211\u6000\u7591\u4E2D\u6478\u7D22\u7684\u4EBA\uFF1B\u5F62\u6001\u53EF\u4EE5\u662F\u77ED\u5267\u3001\u8BBF\u8C08\u5F0F\u6545\u4E8B\u3001\u52A8\u753B\u6216\u56FE\u6587\u8F6E\u64AD\uFF0C\u4F46\u5FC5\u987B\u9002\u5408\u4E00\u4E24\u4EBA\u5C0F\u56E2\u961F 2 \u5468\u5185\u505A\u51FA\u6837\u7247\uFF1B\u6BCF\u96C6\u4E0D\u9650\u9898\u6750\u4F46\u8981\u80FD\u56F4\u7ED5\u540C\u4E00\u4E2A\u680F\u76EE\u5185\u6838\u6301\u7EED\u4EA7\u51FA\u81F3\u5C11 10 \u96C6\uFF1B\u4E0D\u7F16\u9020\u771F\u5B9E\u4EBA\u7269\u7ECF\u5386\u6216\u6570\u636E\uFF0C\u4E0D\u6D89\u53CA\u771F\u5B9E\u516C\u53F8/\u54C1\u724C\uFF0C\u4E0D\u5199\u8FDD\u6CD5\u6216\u6B67\u89C6\u5185\u5BB9\u3002",
        "",
        "\u4EA4\u4ED8\uFF1A\u7ED9\u51FA 2\u20133 \u4E2A\u673A\u5236\u660E\u663E\u4E0D\u540C\u7684\u5185\u5BB9/\u6545\u4E8B\u65B9\u6848\u3002\u6BCF\u4E2A\u5199\u6E05\u4E00\u53E5\u8BDD\u680F\u76EE\u547D\u9898\u3001\u6838\u5FC3\u4EBA\u7269/\u51B2\u7A81\u4E0E\u5355\u96C6\u7ED3\u6784\u3001\u89C2\u4F17\u4E3A\u4EC0\u4E48\u5171\u9E23\u5E76\u613F\u610F\u8F6C\u53D1\u3001\u5982\u4F55\u4F4E\u6210\u672C\u6301\u7EED\u66F4\u65B0\u3001\u4E3A\u4EC0\u4E48\u4E0D\u5BB9\u6613\u88AB\u540C\u8D28\u5185\u5BB9\u6DF9\u6CA1\u30012 \u5468\u6837\u7247\u8303\u56F4\u3001\u4E00\u5468\u5185\u5982\u4F55\u9A8C\u8BC1\u5B8C\u64AD/\u8F6C\u53D1\u610F\u613F\u4E0E\u5931\u8D25\u5224\u636E\u3001\u6700\u5927\u98CE\u9669\u3002"
      ].join("\n"),
      en: [
        "# Content / story concept: a short workplace-story series for people starting their careers",
        "",
        "Context: a new short-video or illustrated story series for 22\u201328-year-old workplace newcomers, 3\u20135 minutes per episode. No preachy success formulas, no anxiety selling and no detached glossy fantasy. Every episode should centre on one concrete work moment that makes viewers want to forward it to a colleague and come back for the next episode.",
        "",
        "Goals and constraints: audience is people 1\u20133 years into work, figuring out teamwork and self-doubt; format can be short drama, interview-style story, animation or illustrated carousel, but a 1\u20132 person team must produce a sample within 2 weeks; the core concept must sustain at least 10 episodes; do not invent real people\u2019s experiences or data, do not use real companies/brands, no unlawful or discriminatory content.",
        "",
        "Deliverable: 2\u20133 content concepts with clearly different mechanics. For each, cover the one-line editorial premise, central character/conflict and episode structure, why viewers feel seen and share it, how to keep producing cheaply, why it does not get lost in look-alike content, the 2-week sample scope, a one-week test of completion/share intent with failure criteria, and the biggest risk."
      ].join("\n")
    },
    course: {
      zh: [
        "# \u8BFE\u7A0B / \u5B66\u4E60\u4F53\u9A8C\uFF1A\u8BA9\u96F6\u57FA\u7840\u6210\u5E74\u4EBA\u771F\u6B63\u5F00\u53E3\u8BF4\u82F1\u8BED\u7684 7 \u5929\u5165\u95E8\u8425",
        "",
        "\u80CC\u666F\uFF1A\u5F88\u591A\u6210\u5E74\u4EBA\u5B66\u8FC7\u591A\u5E74\u82F1\u8BED\uFF0C\u4F46\u4ECD\u7136\u4E0D\u6562\u5F00\u53E3\u3002\u60F3\u8BBE\u8BA1\u4E00\u4E2A 7 \u5929\u3001\u6BCF\u5929 15 \u5206\u949F\u7684\u7EBF\u4E0A\u5165\u95E8\u5B66\u4E60\u4F53\u9A8C\uFF0C\u76EE\u6807\u662F\u8BA9\u53C2\u4E0E\u8005\u5728\u771F\u5B9E\u573A\u666F\u91CC\u5B8C\u6210\u7B2C\u4E00\u6B21\u5B8C\u6574\u5BF9\u8BDD\uFF0C\u5E76\u613F\u610F\u7EE7\u7EED\u5B66\u4E0B\u53BB\uFF0C\u800C\u4E0D\u662F\u80CC\u5355\u8BCD\u6253\u5361\u6216\u770B\u5F55\u64AD\u8BFE\u3002",
        "",
        "\u76EE\u6807\u4E0E\u7EA6\u675F\uFF1A\u5B66\u5458\u662F 25\u201340 \u5C81\u7684\u804C\u573A\u4EBA\uFF0C\u57FA\u7840\u8584\u5F31\u3001\u65F6\u95F4\u788E\u7247\u5316\u3001\u5BB3\u6015\u51FA\u9519\uFF1B\u4E00\u4E24\u4F4D\u8001\u5E08\u5373\u53EF\u8FD0\u8425\uFF0C\u9884\u7B97\u6709\u9650\uFF0C\u4E0D\u505A\u6602\u8D35\u4E00\u5BF9\u4E00\u5916\u6559\uFF0C\u4E0D\u7528\u5938\u5927\u627F\u8BFA\uFF08\u5982\u201C7 \u5929\u6D41\u5229\u201D\uFF09\uFF0C\u4E0D\u5236\u9020\u7F9E\u803B\u611F\u6216\u7126\u8651\uFF1B\u4E0D\u7F16\u9020\u5B66\u4E60\u6548\u679C\u6570\u636E\uFF0C\u4E0D\u6D89\u53CA\u771F\u5B9E\u673A\u6784\u3002",
        "",
        "\u4EA4\u4ED8\uFF1A\u7ED9\u51FA 2\u20133 \u4E2A\u673A\u5236\u660E\u663E\u4E0D\u540C\u7684\u5B66\u4E60\u4F53\u9A8C/\u4EA7\u54C1\u6982\u5FF5\u3002\u6BCF\u4E2A\u5199\u6E05\u4E00\u53E5\u8BDD\u5B66\u4E60\u627F\u8BFA\u3001\u6BCF\u5929\u7684\u5177\u4F53\u52A8\u4F5C\u4E0E\u53CD\u9988\u3001\u5B66\u5458\u4E3A\u4EC0\u4E48\u613F\u610F\u575A\u6301\u3001\u6559\u5E08\u5982\u4F55\u4F4E\u6210\u672C\u63D0\u4F9B\u4E2A\u6027\u5316\u53CD\u9988\u3001\u4E0E\u5E38\u89C1\u80CC\u5355\u8BCD/\u5F55\u64AD\u8BFE\u7684\u672C\u8D28\u533A\u522B\u30017 \u5929\u6700\u5C0F\u8303\u56F4\u3001\u4E00\u5468\u5185\u5982\u4F55\u9A8C\u8BC1\u5F00\u53E3\u884C\u4E3A\u4E0E\u5931\u8D25\u5224\u636E\u3001\u6700\u5927\u98CE\u9669\u3002"
      ].join("\n"),
      en: [
        "# Course / learning experience: a 7-day beginner speaking bootcamp for adults who freeze up in English",
        "",
        "Context: many adults studied English for years but still dare not speak. Design a 7-day, 15-minutes-a-day online beginner experience that gets participants through a first complete real-life conversation and makes them want to continue \u2014 not vocabulary check-ins or recorded lectures.",
        "",
        "Goals and constraints: learners are 25\u201340-year-old working adults with weak basics, fragmented time and fear of mistakes; one or two teachers must be able to run it on a small budget, no expensive 1-on-1 foreign tutors, no exaggerated promises (like \u201Cfluent in 7 days\u201D), no shaming or anxiety; do not invent learning-outcome data or use real institutions.",
        "",
        "Deliverable: 2\u20133 learning concepts with clearly different mechanics. For each, cover the one-line learning promise, the daily action and feedback, why learners stick with it, how teachers give personalized feedback at low cost, how it differs fundamentally from vocabulary apps or recorded courses, the smallest 7-day scope, a one-week test of speaking behaviour with failure criteria, and the biggest risk."
      ].join("\n")
    },
    general: {
      zh: [
        "# \u901A\u7528\u8BBE\u8BA1\uFF1A\u628A\u793E\u533A\u5FEB\u9012\u9A7F\u7AD9\u7684\u53D6\u4EF6\u6D41\u7A0B\u91CD\u65B0\u8BBE\u8BA1\u5F97\u66F4\u7701\u5FC3",
        "",
        "\u80CC\u666F\u4E0E\u95EE\u9898\uFF1A\u793E\u533A\u5FEB\u9012\u9A7F\u7AD9\u6BCF\u5929\u508D\u665A\u9AD8\u5CF0\u6392\u961F\u7EA6 15 \u5206\u949F\uFF0C\u5C45\u6C11\u8981\u5728\u4E00\u5806\u5305\u88F9\u91CC\u81EA\u5DF1\u627E\u8D27\u67B6\u53F7\uFF0C\u8001\u4EBA\u770B\u4E0D\u6E05\u624B\u673A\u53D6\u4EF6\u7801\uFF0C\u7AD9\u957F\u4E5F\u5FD9\u5F97\u6CA1\u7A7A\u89E3\u91CA\u3002\u522B\u4EBA\u901A\u5E38\u7684\u89E3\u6CD5\u662F\u518D\u52A0\u67DC\u5B50\u6216\u8BA9\u7528\u6237\u591A\u7B49\uFF0C\u4F46\u573A\u5730\u548C\u9884\u7B97\u90FD\u4E0D\u5141\u8BB8\u3002",
        "",
        "\u76EE\u6807\u4E0E\u8FB9\u754C\uFF1A\u8BA9\u7B2C\u4E00\u6B21\u6765\u7684\u5C45\u6C11 1 \u5206\u949F\u5185\u77E5\u9053\u5305\u88F9\u5728\u54EA\u3001\u54EA\u91CC\u6392\u961F\u3001\u600E\u4E48\u53D6\uFF1B\u8BA9\u7AD9\u957F\u5728\u6700\u5FD9\u65F6\u4E5F\u51E0\u4E4E\u4E0D\u7528\u989D\u5916\u89E3\u91CA\u3002\u53EF\u7528\u9884\u7B97 \u22643000 \u5143\uFF0C\u4E00\u4EBA\u517C\u804C\u7EF4\u62A4\uFF0C\u4E0D\u80FD\u8981\u6C42\u5C45\u6C11\u4E0B\u8F7D\u65B0 App \u6216\u6CE8\u518C\u8D26\u53F7\uFF0C\u4E0D\u80FD\u589E\u52A0\u5927\u578B\u786C\u4EF6\uFF0C\u4E0D\u7F16\u9020\u4F7F\u7528\u6570\u636E\u3002",
        "",
        "\u8FD9\u4E2A\u793A\u4F8B\u53EF\u4EE5\u539F\u6837\u751F\u6210\uFF0C\u4E5F\u53EF\u4EE5\u6574\u6BB5\u66FF\u6362\u6210\u4F60\u60F3\u8BBE\u8BA1\u7684\u4EFB\u4F55\u5BF9\u8C61\uFF08\u6D41\u7A0B\u3001\u7A7A\u95F4\u3001\u793E\u533A\u9879\u76EE\u3001\u5DE5\u4F5C\u65B9\u6CD5\u7B49\uFF09\u3002",
        "",
        "\u4EA4\u4ED8\uFF1A\u7ED9\u51FA 2\u20133 \u4E2A\u673A\u5236\u660E\u663E\u4E0D\u540C\u7684\u5B8C\u6574\u65B9\u6848\u3002\u6BCF\u4E2A\u5199\u6E05\u4E00\u53E5\u8BDD\u6838\u5FC3\u4E3B\u5F20\u3001\u5173\u952E\u89D2\u8272\u5177\u4F53\u600E\u4E48\u505A\u3001\u4E3A\u4EC0\u4E48\u4ED6\u4EEC\u4F1A\u613F\u610F\u53C2\u4E0E\u6216\u4F7F\u7528\u3001\u53CD\u9988\u73AF\u5982\u4F55\u8FD0\u8F6C\u3001\u4E3A\u4EC0\u4E48\u4E0D\u662F\u6362\u76AE\u3001\u6700\u5C0F\u53EF\u9A8C\u8BC1\u8303\u56F4\u3001\u4E00\u5468\u5185\u7684\u9A8C\u8BC1\u65B9\u5F0F\u4E0E\u53EF\u89C2\u5BDF\u5931\u8D25\u5224\u636E\u3001\u6700\u5927\u98CE\u9669\u3002"
      ].join("\n"),
      en: [
        "# General design: make parcel pickup at a neighbourhood station less painful",
        "",
        "Context and problem: every evening peak, residents queue about 15 minutes at the neighbourhood parcel station, then search shelves for their own package; older residents struggle to read pickup codes on their phones, while the station owner is too busy to explain. The usual fix is adding more lockers or asking people to wait \u2014 neither space nor budget allows that.",
        "",
        "Goals and boundaries: a first-time resident should know within 1 minute where their parcel is, where to queue and how to pick it up; the owner should need almost no extra explaining at peak time. Budget \u2264 CNY 3,000, one part-time maintainer, no new app or account for residents, no big hardware, no invented usage data.",
        "",
        "This example can be generated as-is, or replaced entirely with any object you want to design (process, space, community project, way of working, etc.).",
        "",
        "Deliverable: 2\u20133 complete concepts with clearly different mechanics. For each, cover the one-line core idea, what key actors concretely do, why they willingly join or use it, how the feedback loop works, why it is not a reskin, the smallest testable scope, a one-week test with observable failure criteria, and the biggest risk."
      ].join("\n")
    }
  };
  var TOPICS = [
    { id: "game", labelKey: "modeGame", descKey: "modeGameDesc", briefKey: "briefGame", exampleKey: "game" },
    { id: "product", labelKey: "modeProduct", descKey: "modeProductDesc", briefKey: "briefProduct", exampleKey: "product" },
    { id: "marketing", labelKey: "modeMarketing", descKey: "modeMarketingDesc", briefKey: "briefMarketing", exampleKey: "marketing" },
    { id: "content", labelKey: "modeContent", descKey: "modeContentDesc", briefKey: "briefContent", exampleKey: "content" },
    { id: "course", labelKey: "modeCourse", descKey: "modeCourseDesc", briefKey: "briefCourse", exampleKey: "course" },
    { id: "general", labelKey: "modeGeneral", descKey: "modeGeneralDesc", briefKey: "briefGeneral", exampleKey: "general" }
  ];
  var DICT = {
    zh: {
      navLabel: "\u8BBE\u8BA1\u5DE5\u4F5C\u53F0",
      eyebrow: "PLANDIVERGENCE / MULTI-MODE DESIGN",
      panelTitle: "PlanDivergence \u591A\u6A21\u5F0F\u8BBE\u8BA1\u5DE5\u4F5C\u53F0",
      panelSubtitle: "\u9009\u4E00\u4E2A\u8BBE\u8BA1\u6A21\u5F0F\uFF1A\u53EF\u8BBE\u8BA1\u6E38\u620F\u73A9\u6CD5\u3001\u4EA7\u54C1\u670D\u52A1\u3001\u54C1\u724C\u6D3B\u52A8\u3001\u5185\u5BB9\u6545\u4E8B\u3001\u8BFE\u7A0B\u4F53\u9A8C\uFF0C\u6216\u4EFB\u4F55\u81EA\u5B9A\u4E49\u4E3B\u9898\u3002\u5148\u7528 Creative \u56DB\u9636\u6BB5/\u6E38\u620F\u53CC\u8F68\u53D1\u6563\uFF0C\u6216 Direct \u5FEB\u901F\u76F4\u51FA\uFF1B\u9700\u8981\u65F6\u6253\u5F00\u300CAI\u5BA1\u6838\u300D\uFF0C\u53EA\u51FA\u63D0\u6848\u3001\u4E0D\u5199\u6B63\u5F0F\u8BA1\u5212\u3002",
      modeLabel: "\u8BBE\u8BA1\u4E3B\u9898",
      modeLabelHint: "\u4E3B\u9898\u51B3\u5B9A\u793A\u4F8B\u7B80\u62A5\u4E0E\u5B57\u6BB5\u63D0\u793A\uFF0C\u751F\u6210\u65B9\u5F0F\u51B3\u5B9A\u8C03\u7528\u6B21\u6570\u4E0E\u6D41\u7A0B\u3002\u5207\u6362\u4E3B\u9898\u6216\u751F\u6210\u65B9\u5F0F\u4F1A\u6E05\u7A7A\u5F53\u524D\u7ED3\u679C\uFF1B\u5DF2\u6539\u5199\u7684\u7B80\u62A5\u4F1A\u4FDD\u7559\u3002",
      metaTopic: "\u793A\u4F8B\u7B80\u62A5 \xB7 \u53EF\u9009 Creative \u6216 Direct",
      engineLabel: "\u751F\u6210\u65B9\u5F0F",
      engineCreative: "Creative \u56DB\u9636\u6BB5\uFF084 \u6B21\u8C03\u7528\uFF09",
      engineDirect: "Direct \u5355\u6B21\u76F4\u51FA\uFF081 \u6B21\u8C03\u7528\uFF09",
      engineGameFixed: "\u6E38\u620F\u73A9\u6CD5\u8BBE\u8BA1\u56FA\u5B9A\u8D70 Direct + Creative \u53CC\u8F68\uFF085 \u6B21\u8C03\u7528\uFF0C\u53EF\u7531\u4EBA\u5E76\u6392\u6BD4\u8F83\uFF09",
      briefKeptNotice: "\u5DF2\u4FDD\u7559\u4F60\u6539\u5199\u7684\u7B80\u62A5\uFF1B\u70B9\u300C\u91CD\u7F6E\u4E3A\u793A\u4F8B\u7B80\u62A5\u300D\u53EF\u8F7D\u5165\u5F53\u524D\u4E3B\u9898\u793A\u4F8B",
      criteriaNotAppliedHint: "\u5F53\u524D\u300CAI\u5BA1\u6838\u300D\u5F00\u5173\u5173\u95ED\uFF1A\u8FD9\u4E9B\u6807\u51C6\u4E0D\u4F1A\u5728\u672C\u6B21\u751F\u6210\u65F6\u81EA\u52A8\u751F\u6548\uFF1B\u751F\u6210\u540E\u53EF\u5230\u7ED3\u679C\u9875\u70B9\u300C\u4E3A\u5F53\u524D\u63D0\u6848\u8FD0\u884C AI \u5BA1\u6838\u300D\uFF0C\u6309\u70B9\u51FB\u65F6\u8F93\u5165\u7684\u6807\u51C6\u5BA1\u6838\uFF08\u7559\u7A7A\u5219\u7528\u9ED8\u8BA4\u91CF\u8868\uFF09\u3002",
      modeGame: "\u6E38\u620F\u73A9\u6CD5\u8BBE\u8BA1",
      modeGameDesc: "\u53CC\u8F68\u63D0\u6848\uFF1ADirect \u5F3A\u76F4\u51FA + Creative \u56DB\u9636\u6BB5\uFF0C\u9002\u5408\u6E38\u620F\u673A\u5236\u63A2\u7D22",
      modeProduct: "\u4EA7\u54C1 / \u670D\u52A1\u8BBE\u8BA1",
      modeProductDesc: "\u4E3A\u4EA7\u54C1\u3001\u670D\u52A1\u6216\u5C0F\u5DE5\u5177\u8BBE\u8BA1\u5DEE\u5F02\u5316\u6982\u5FF5\u4E0E\u9A8C\u8BC1\u8DEF\u5F84",
      modeMarketing: "\u54C1\u724C / \u8425\u9500\u6D3B\u52A8",
      modeMarketingDesc: "\u6D3B\u52A8\u3001\u4F20\u64AD\u3001\u54C1\u724C\u4F53\u9A8C\u4E0E\u589E\u957F\u673A\u5236",
      modeContent: "\u5185\u5BB9 / \u6545\u4E8B\u521B\u610F",
      modeContentDesc: "\u680F\u76EE\u3001\u6545\u4E8B\u3001\u77ED\u89C6\u9891\u6216\u5185\u5BB9\u4EA7\u54C1",
      modeCourse: "\u8BFE\u7A0B / \u5B66\u4E60\u4F53\u9A8C",
      modeCourseDesc: "\u8BFE\u7A0B\u3001\u5B66\u4E60\u8DEF\u5F84\u6216\u8BAD\u7EC3\u4F53\u9A8C",
      modeGeneral: "\u901A\u7528 / \u81EA\u5B9A\u4E49",
      modeGeneralDesc: "\u4EFB\u4F55\u4E3B\u9898\uFF1A\u6D41\u7A0B\u3001\u7A7A\u95F4\u3001\u793E\u533A\u3001\u5DE5\u4F5C\u65B9\u6CD5\u2026\u2026\u6309\u4F60\u7684\u7B80\u62A5\u6765",
      modeDirect: "\u5FEB\u901F\u76F4\u51FA",
      modeDirectDesc: "\u5355\u6B21\u5F3A\u76F4\u51FA\uFF0C\u6700\u5FEB\u62FF\u5230 2\u20133 \u6761\u4E0D\u540C\u65B9\u5411\u7684\u65B9\u6848",
      metaGame: "\u53CC\u8F68 \xB7 5 \u6B21\u8C03\u7528 \xB7 AI\u5BA1\u6838 +2",
      metaCreative: "Creative \u56DB\u9636\u6BB5 \xB7 4 \u6B21\u8C03\u7528 \xB7 AI\u5BA1\u6838 +2",
      metaDirect: "Direct \u5355\u6B21\u76F4\u51FA \xB7 1 \u6B21\u8C03\u7528 \xB7 AI\u5BA1\u6838 +2",
      briefGame: "\u6E38\u620F\u73A9\u6CD5\u8BBE\u8BA1\u7B80\u62A5",
      briefProduct: "\u4EA7\u54C1 / \u670D\u52A1\u8BBE\u8BA1\u7B80\u62A5",
      briefMarketing: "\u54C1\u724C / \u8425\u9500\u6D3B\u52A8\u7B80\u62A5",
      briefContent: "\u5185\u5BB9 / \u6545\u4E8B\u521B\u610F\u7B80\u62A5",
      briefCourse: "\u8BFE\u7A0B / \u5B66\u4E60\u4F53\u9A8C\u7B80\u62A5",
      briefGeneral: "\u8BBE\u8BA1\u7B80\u62A5\uFF08\u4EFB\u4F55\u7C7B\u578B\uFF09",
      briefLabel: "\u8BBE\u8BA1\u7B80\u62A5",
      briefPlaceholder: "\u5199\u51FA\u80CC\u666F\u3001\u76EE\u6807\u7528\u6237/\u53C2\u4E0E\u8005\u3001\u76EE\u6807\u4E0E\u65F6\u95F4/\u4EBA\u624B/\u9884\u7B97\u7B49\u786C\u7EA6\u675F\uFF0C\u4EE5\u53CA\u6700\u60F3\u9A8C\u8BC1\u7684\u95EE\u9898\u2026\u2026",
      loadExample: "\u91CD\u7F6E\u4E3A\u793A\u4F8B\u7B80\u62A5",
      exampleLoaded: "\u5DF2\u91CD\u7F6E\u4E3A\u793A\u4F8B\u7B80\u62A5\uFF0C\u53EF\u76F4\u63A5\u4FEE\u6539\u6216\u751F\u6210",
      examplePrefilled: "\u5F53\u524D\u4E3A\u793A\u4F8B\u7B80\u62A5\uFF08\u53EF\u76F4\u63A5\u6539\u5199\uFF09\xB7 \u4E0D\u4F1A\u81EA\u52A8\u53D1\u8D77\u8C03\u7528",
      workspaceLabel: "\u4FDD\u5B58\u5230\u5DE5\u4F5C\u533A",
      workspaceHint: "\u4EA7\u7269\u5199\u5165\u8BE5\u5DE5\u4F5C\u533A\u7684 .plan-divergence/runs \u76EE\u5F55\u3002",
      workspaceLoading: "\u6B63\u5728\u8BFB\u53D6\u5DE5\u4F5C\u533A\u2026\u8BF7\u7A0D\u5019\u3002",
      workspaceError: "\u8BFB\u53D6\u5DE5\u4F5C\u533A\u5931\u8D25\uFF0C\u6682\u65F6\u65E0\u6CD5\u786E\u5B9A\u4EA7\u7269\u4FDD\u5B58\u4F4D\u7F6E\uFF1B\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5\u3002",
      workspaceEmpty: "\u6CA1\u6709\u53EF\u7528\u5DE5\u4F5C\u533A\uFF0C\u65E0\u6CD5\u786E\u5B9A\u4EA7\u7269\u4FDD\u5B58\u4F4D\u7F6E\uFF1B\u8BF7\u5148\u5728 DSH \u4E2D\u6253\u5F00\u4E00\u4E2A\u5DE5\u4F5C\u533A\u3002",
      workspaceRequiredError: "\u8BF7\u5148\u9009\u62E9\u5DE5\u4F5C\u533A\uFF0C\u518D\u751F\u6210\u6216\u8FD0\u884C AI \u5BA1\u6838\u3002",
      workspaceInvalidError: "\u6240\u9009\u5DE5\u4F5C\u533A\u4E0D\u53EF\u8BBF\u95EE\u6216\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002",
      aiReviewLabel: "AI\u5BA1\u6838",
      aiReviewHint: "\u6253\u5F00\u540E\uFF0C\u751F\u6210\u65F6\u81EA\u52A8\u9644\u5E26 AI \u5BA1\u6838\uFF1A2 \u4F4D\u72EC\u7ACB AI \u76F2\u8BC4\u5458\u6309\u4E0B\u65B9\u300CAI\u5BA1\u6838\u6807\u51C6\u300D\uFF08\u7559\u7A7A\u5219\u7528\u9ED8\u8BA4\u91CF\u8868\uFF09\u533F\u540D\u6253\u5206\u5E76\u6392\u5E8F\uFF0C\u989D\u5916 2 \u6B21\u8C03\u7528\u3002\u9ED8\u8BA4\u5173\u95ED\uFF1B\u4E5F\u53EF\u5148\u751F\u6210\uFF0C\u518D\u5728\u7ED3\u679C\u9875\u4E3A\u5F53\u524D\u63D0\u6848\u5355\u72EC\u8FD0\u884C\uFF08\u540C\u6837 +2 \u6B21\uFF0C\u4E0D\u91CD\u65B0\u751F\u6210\u63D0\u6848\uFF09\u3002",
      switchOn: "\u5DF2\u5F00\u542F",
      switchOff: "\u5DF2\u5173\u95ED",
      costNoReview: "\u5C06\u8FD0\u884C 5 \u6B21\u6A21\u578B\u8C03\u7528\uFF08Direct 1 + Creative 4\uFF09",
      costWithReview: "\u5C06\u8FD0\u884C 7 \u6B21\u6A21\u578B\u8C03\u7528\uFF08Direct 1 + Creative 4 + AI\u5BA1\u6838 2\uFF09",
      costCreative: "\u5C06\u8FD0\u884C 4 \u6B21\u6A21\u578B\u8C03\u7528\uFF08Creative Mode \u56DB\u9636\u6BB5\uFF09",
      costCreativeReview: "\u5C06\u8FD0\u884C 6 \u6B21\u6A21\u578B\u8C03\u7528\uFF08Creative 4 + AI\u5BA1\u6838 2\uFF09",
      costDirect: "\u5C06\u8FD0\u884C 1 \u6B21\u6A21\u578B\u8C03\u7528\uFF08Direct Mode \u5F3A\u76F4\u51FA\uFF09",
      costDirectReview: "\u5C06\u8FD0\u884C 3 \u6B21\u6A21\u578B\u8C03\u7528\uFF08Direct 1 + AI\u5BA1\u6838 2\uFF09",
      generate: "\u751F\u6210\u73A9\u6CD5\u63D0\u6848",
      generateCreative: "\u751F\u6210\u521B\u610F\u63D0\u6848",
      generatingBtn: "\u751F\u6210\u4E2D\uFF0C\u8BF7\u7A0D\u5019\u2026",
      generating: "\u751F\u6210\u4E2D",
      progressTitle: "\u6B63\u5728\u751F\u6210\u73A9\u6CD5\u63D0\u6848",
      progressDirect: "Direct Mode\uFF1A\u5F3A\u5355\u6B21\u76F4\u51FA\uFF081 \u6B21\u8C03\u7528\uFF09",
      progressCreative: "Creative Mode\uFF1A\u56DB\u9636\u6BB5\u534F\u8BAE\uFF084 \u6B21\u8C03\u7528\uFF09",
      progressCreativeFour: "Creative Mode\uFF1A\u91C7\u79CD \u2192 \u78B0\u649E\u6742\u4EA4 \u2192 \u73B0\u5B9E\u5BA1\u7A3F \u2192 \u6210\u54C1\uFF084 \u6B21\u8C03\u7528\uFF09",
      progressReview: "AI\u5BA1\u6838\uFF1A2 \u4F4D\u72EC\u7ACB\u76F2\u8BC4\u5458\uFF082 \u6B21\u8C03\u7528\uFF09",
      progressRouteDsh: "DSH \u6A21\u578B\u6865\u63A5 \xB7 {provider} / {model}",
      progressRoute: "\u5F53\u524D\u6A21\u578B\u8DEF\u7531 \xB7 {provider} / {model}",
      progressWaiting: "\u6B63\u5728\u89E3\u6790\u6A21\u578B\u8DEF\u7531\u2026",
      progressNoteDsh: "\u6A21\u578B\u8BF7\u6C42\u7ECF DSH \u5BBF\u4E3B LLM \u670D\u52A1\u8DEF\u7531\uFF0C\u4F7F\u7528\u4F60\u5728 DSH \u4E2D\u9009\u5B9A\u7684\u6A21\u578B\u4E0E\u51ED\u636E\uFF1B\u4E0B\u9762\u7684\u5B9E\u9645\u8BF7\u6C42\u72B6\u6001\u4F1A\u5B9E\u65F6\u66F4\u65B0\u3002",
      progressRunningRequest: "\u8FDB\u884C\u4E2D\u2026",
      progressRequestDone: "{ms} ms \xB7 {tokens} tokens",
      progressRequestFailed: "\u5931\u8D25\uFF1A{msg}",
      stageDirect: "Direct \u5F3A\u76F4\u51FA",
      stageSeed: "Creative 1/4 \xB7 \u91C7\u79CD",
      stageHybrid: "Creative 2/4 \xB7 \u6742\u4EA4",
      stageCritique: "Creative 3/4 \xB7 \u73B0\u5B9E\u5BA1\u7A3F",
      stageFinalize: "Creative 4/4 \xB7 \u6210\u54C1\u4FEE\u8865",
      stageReview: "AI \u5BA1\u6838 \xB7 \u76F2\u8BC4",
      progressIndeterminate: "\u8BF7\u4FDD\u6301\u672C\u9762\u677F\u6253\u5F00\uFF1A\u79BB\u5F00\u6216\u5207\u6362\u4FA7\u680F\u5165\u53E3\u4F1A\u53D6\u6D88\u672C\u6B21\u751F\u6210\u3002\u65F6\u95F4\u53D6\u51B3\u4E8E\u63D0\u4F9B\u65B9\uFF1B\u65E0\u5BA1\u6838\u65F6\u7EA6 5 \u6B21\u8C03\u7528\uFF0C\u5F00\u542F\u5BA1\u6838\u65F6\u7EA6 7 \u6B21\u3002",
      progressIndeterminateGeneric: "\u8BF7\u4FDD\u6301\u672C\u9762\u677F\u6253\u5F00\uFF1A\u79BB\u5F00\u6216\u5207\u6362\u4FA7\u680F\u5165\u53E3\u4F1A\u53D6\u6D88\u672C\u6B21\u751F\u6210\u3002\u65F6\u95F4\u53D6\u51B3\u4E8E\u63D0\u4F9B\u65B9\uFF1B\u5B9E\u9645\u8C03\u7528\u6B21\u6570\u4EE5\u8FD0\u884C\u7ED3\u679C\u4E3A\u51C6\u3002",
      elapsed: "\u5DF2\u7528 {s} \u79D2",
      cancel: "\u53D6\u6D88\u751F\u6210",
      cancelReview: "\u53D6\u6D88\u5BA1\u6838",
      cancelled: "\u5DF2\u53D6\u6D88\u672C\u6B21\u751F\u6210\uFF1B\u7B80\u62A5\u4E0E\u5F00\u5173\u72B6\u6001\u5DF2\u4FDD\u7559\u3002",
      reviewCancelled: "\u5DF2\u53D6\u6D88 AI \u5BA1\u6838\uFF1B\u73B0\u6709\u63D0\u6848\u4FDD\u7559\u3002",
      statusStarted: "\u5DF2\u5F00\u59CB\u751F\u6210\u63D0\u6848\u3002\u8BF7\u4FDD\u6301\u672C\u9762\u677F\u6253\u5F00\u3002",
      statusCompleted: "\u751F\u6210\u5B8C\u6210\uFF1A{direct} \u6761 Direct \u63D0\u6848 + {creative} \u6761 Creative \u63D0\u6848\u3002",
      statusCompletedReview: "\u751F\u6210\u5B8C\u6210\uFF1A{direct} \u6761 Direct \u63D0\u6848 + {creative} \u6761 Creative \u63D0\u6848\uFF0C\u542B AI \u5BA1\u6838\u3002",
      statusCompletedCreative: "\u751F\u6210\u5B8C\u6210\uFF1A\u5171 {n} \u6761\u63D0\u6848\u3002",
      statusCompletedCreativeReview: "\u751F\u6210\u5B8C\u6210\uFF1A\u5171 {n} \u6761\u63D0\u6848\uFF0C\u542B AI \u5BA1\u6838\u3002",
      statusFailed: "\u751F\u6210\u672A\u5B8C\u6210\u3002",
      statusReviewStarted: "\u5DF2\u5F00\u59CB\u4E3A\u5F53\u524D\u63D0\u6848\u8FD0\u884C AI \u5BA1\u6838\u3002",
      statusReviewCompleted: "AI \u5BA1\u6838\u5B8C\u6210\uFF0C\u5408\u8BAE\u9996\u9009 {title}\u3002",
      statusReviewFailed: "AI \u5BA1\u6838\u672A\u5B8C\u6210\uFF0C\u73B0\u6709\u63D0\u6848\u4FDD\u7559\u3002",
      errorTitle: "\u8FD9\u6B21\u751F\u6210\u6CA1\u6709\u5B8C\u6210",
      emptyBrief: "\u8BF7\u5148\u586B\u5199\u5F53\u524D\u6A21\u5F0F\u7684\u7B80\u62A5\u3002",
      networkError: "\u65E0\u6CD5\u8FDE\u63A5\u5230\u63D2\u4EF6\u540E\u7AEF\uFF0C\u8BF7\u786E\u8BA4 PlanDivergence \u63D2\u4EF6\u6B63\u5728\u8FD0\u884C\u540E\u91CD\u8BD5\u3002",
      retry: "\u91CD\u8BD5",
      mockWarning: "\u79BB\u7EBF Mock\uFF1A\u5F53\u524D\u8F93\u51FA\u4EC5\u7528\u4E8E\u6F14\u793A\u6D41\u7A0B\u4E0E\u754C\u9762\u7ED3\u6784\uFF0C\u4E0D\u4EE3\u8868\u771F\u5B9E\u6A21\u578B\u521B\u610F\u6216\u8BC4\u5BA1\u6C34\u5E73\u3002",
      realBadge: "\u6A21\u578B\u751F\u6210",
      mockBadge: "\u79BB\u7EBF Mock",
      resultMeta: "{provider} / {model} \xB7 \u5171 {requests} \u6B21\u8C03\u7528 \xB7 \u8FD0\u884C {runId}",
      tabsAria: "\u7ED3\u679C\u89C6\u56FE",
      tabsProposals: "\u73A9\u6CD5\u63D0\u6848",
      tabsCreative: "\u63D0\u6848",
      tabsReview: "AI \u5BA1\u6838",
      directTrack: "Track A \xB7 Direct Mode\uFF08\u5F3A\u5355\u6B21\u76F4\u51FA\uFF09",
      creativeTrack: "Track B \xB7 Creative Mode\uFF08\u56DB\u9636\u6BB5\u534F\u8BAE\uFF09",
      directHeading: "Direct Mode \xB7 \u5F3A\u5355\u6B21\u76F4\u51FA",
      creativeHeading: "Creative Mode \xB7 \u56DB\u9636\u6BB5\u534F\u8BAE",
      processSeeds: "\u91C7\u79CD {n} \u9897",
      processHybrids: "\u6742\u4EA4\u65B9\u5411 {n} \u4E2A",
      processCritiques: "\u5BA1\u7A3F\u610F\u89C1 {n} \u6761",
      defaultAnswerTitle: "\u6807\u51C6\u7B54\u6848\u9776\u5FC3\uFF08\u91C7\u79CD\u65F6\u8981\u9003\u9038\u7684\u9ED8\u8BA4\u505A\u6CD5\uFF09",
      badgeDirect: "Direct \u5355\u6B21\u76F4\u51FA",
      badgeCreative: "Creative \u56DB\u9636\u6BB5",
      badgeDual: "Direct + Creative \u53CC\u8F68",
      finalistCount: "{n} \u6761",
      sourceDirect: "Direct",
      sourceCreative: "Creative",
      sectionOneLine: "\u4E00\u53E5\u8BDD\u547D\u9898",
      sectionMechanism: "\u5B8C\u6574\u673A\u5236",
      sectionNovelty: "\u6838\u5FC3\u65B0\u9896\u70B9",
      sectionSelfInterest: "\u5173\u952E\u884C\u52A8\u8005\u4E3A\u4F55\u613F\u610F\u53C2\u4E0E",
      sectionFeedback: "\u6838\u5FC3\u53CD\u9988\u73AF",
      sectionTest: "\u4E00\u5468\u5185\u6700\u5C0F\u9A8C\u8BC1",
      sectionFail: "\u5931\u8D25\u5224\u636E",
      sectionRisk: "\u6700\u5927\u98CE\u9669",
      sectionMore: "\u4E00\u5468\u6D4B\u8BD5\u3001\u5931\u8D25\u5224\u636E\u4E0E\u6700\u5927\u98CE\u9669",
      reviewTitle: "AI \u5BA1\u6838\u7ED3\u679C",
      reviewNote: "AI \u5BA1\u6838\u53EA\u662F\u533F\u540D\u6587\u672C\u63A8\u6F14\uFF0C\u4E0D\u662F\u4EBA\u7C7B\u8BD5\u73A9\uFF1B\u5206\u6570\u53EA\u7528\u4E8E\u8F85\u52A9\u6BD4\u8F83\uFF0C\u4E0D\u80FD\u66FF\u4EE3\u5B9E\u9645\u7070\u76D2\u9A8C\u8BC1\u3002",
      reviewMockNote: "\u8FD9\u4E9B\u5206\u6570\u662F\u79BB\u7EBF Mock \u793A\u4F8B\uFF0C\u4EC5\u6F14\u793A\u6D41\u7A0B\uFF0C\u4E0D\u4EE3\u8868\u771F\u5B9E\u6A21\u578B\u8BC4\u5BA1\u6C34\u5E73\u3002",
      reviewScaleNote: "\u7559\u7A7A\u300CAI\u5BA1\u6838\u6807\u51C6\u300D\u65F6\u4F7F\u7528\u9ED8\u8BA4\u91CF\u8868\uFF1A\u6E38\u620F\u73A9\u6CD5\u6309 2 \u4EBA\u30018 \u5468\u3001\u22642 \u4E07\u5143\u3001\u5360\u4F4D\u7F8E\u672F\u7070\u76D2\u4E94\u7EF4\uFF1B\u5176\u4ED6\u6A21\u5F0F\u6309\u901A\u7528\u8BBE\u8BA1\u4E94\u7EF4\uFF08\u76EE\u6807\u5951\u5408\u3001\u539F\u521B\u5DEE\u5F02\u3001\u53EF\u6267\u884C\u6027\u3001\u884C\u52A8\u8005\u610F\u613F\u3001\u9A8C\u8BC1\u6E05\u6670\u5EA6\uFF09\u3002\u586B\u5199\u81EA\u5B9A\u4E49\u6807\u51C6\u540E\uFF0CAI \u4E25\u683C\u6309\u4F60\u7684\u6807\u51C6\u9010\u6761\u6253\u5206\u3002",
      reviewCriteriaLabel: "AI\u5BA1\u6838\u6807\u51C6\uFF08\u53EF\u9009\uFF0C\u6BCF\u884C\u4E00\u6761\uFF09",
      reviewCriteriaPlaceholder: "\u7559\u7A7A\u4F7F\u7528\u9ED8\u8BA4\u91CF\u8868\uFF1B\u4E5F\u53EF\u4EE5\u81EA\u5DF1\u5199\uFF0C\u4F8B\u5982\uFF1A\n\u76EE\u6807\u7528\u6237\u4EF7\u503C\uFF1A\u662F\u5426\u89E3\u51B3\u4E00\u4E2A\u771F\u5B9E\u4E14\u9AD8\u9891\u7684\u75DB\u70B9\n\u843D\u5730\u6210\u672C\uFF1A\u4E00\u5468\u5185\u80FD\u5426\u505A\u51FA\u53EF\u6D4B\u8BD5\u7684\u539F\u578B\n\u539F\u521B\u5DEE\u5F02\uFF1A\u662F\u5426\u53EA\u662F\u6362\u76AE\u6216\u5806\u6982\u5FF5",
      reviewCriteriaHint: "\u6BCF\u884C\u4E00\u6761\uFF0C\u6700\u591A 8 \u6761\uFF1B\u6BCF\u6761\u7531 AI \u6309 0\u201310 \u6574\u6570\u6253\u5206\uFF0C\u603B\u5206 = \u5404\u6761\u4E4B\u548C\u3002\u53EF\u5199\u300C\u7EF4\u5EA6\u540D\uFF1A\u8BF4\u660E\u300D\u6216\u53EA\u5199\u7EF4\u5EA6\u540D\u3002",
      reviewCriteriaTooMany: "\u81EA\u5B9A\u4E49 AI \u5BA1\u6838\u6807\u51C6\u6700\u591A\u652F\u6301 8 \u6761\uFF0C\u8BF7\u5408\u5E76\u6216\u7CBE\u7B80\u540E\u518D\u751F\u6210\u6216\u5BA1\u6838\u3002",
      reviewCriteriaSourceCustom: "\u672C\u6B21\u91C7\u7528\uFF1A\u7528\u6237\u81EA\u5B9A\u4E49 {n} \u6761\u6807\u51C6",
      reviewCriteriaSourceGeneral: "\u672C\u6B21\u91C7\u7528\uFF1A\u901A\u7528\u8BBE\u8BA1\u9ED8\u8BA4\u4E94\u7EF4",
      reviewCriteriaSourceGame: "\u672C\u6B21\u91C7\u7528\uFF1A\u6E38\u620F\u73A9\u6CD5\u9ED8\u8BA4\u4E94\u7EF4",
      reviewLanguageNote: "AI \u5BA1\u6838\u63D0\u793A\u8BCD\u4E0E\u5224\u8BCD\u76EE\u524D\u4EE5\u4E2D\u6587\u8F93\u51FA\u3002",
      reviewOptionalTitle: "\u53EF\u9009\uFF1AAI \u5BA1\u6838",
      reviewOptionalHint: "\u5F53\u524D\u63D0\u6848\u5C1A\u672A\u5BA1\u6838\u3002\u53EF\u53EA\u4E3A\u8FD9\u6279\u63D0\u6848\u8FD0\u884C AI \u5BA1\u6838\uFF1A2 \u4F4D\u72EC\u7ACB AI \u76F2\u8BC4\u5458\u6309\u70B9\u51FB\u65F6\u8F93\u5165\u7684\u300CAI\u5BA1\u6838\u6807\u51C6\u300D\uFF08\u7559\u7A7A\u5219\u7528\u5F53\u524D\u9ED8\u8BA4\u91CF\u8868\uFF09\u533F\u540D\u6253\u5206\u5E76\u6392\u5E8F\uFF0C\u989D\u5916 2 \u6B21\u8C03\u7528\uFF0C\u4E0D\u91CD\u65B0\u751F\u6210\u63D0\u6848\u3002",
      runReview: "\u4E3A\u5F53\u524D\u63D0\u6848\u8FD0\u884C AI \u5BA1\u6838\uFF08+2 \u6B21\u8C03\u7528\uFF09",
      reviewRunning: "\u6B63\u5728\u8FD0\u884C AI \u5BA1\u6838\uFF082 \u4F4D\u8BC4\u5BA1\uFF0C2 \u6B21\u8C03\u7528\uFF09\u2026",
      reviewFailedTitle: "AI \u5BA1\u6838\u672A\u5B8C\u6210",
      reviewFailedRetry: "\u73B0\u6709\u63D0\u6848\u4ECD\u4FDD\u7559\uFF0C\u53EF\u4EE5\u7A0D\u540E\u91CD\u8BD5\u4E3A\u5F53\u524D\u63D0\u6848\u8FD0\u884C AI \u5BA1\u6838\u3002",
      reviewFailedInline: "AI \u5BA1\u6838\u672A\u5B8C\u6210\uFF1A{msg}\u3002\u63D0\u6848\u5DF2\u751F\u6210\uFF0C\u53EF\u5728\u4E0B\u65B9\u91CD\u8BD5\u300C\u4E3A\u5F53\u524D\u63D0\u6848\u8FD0\u884C AI \u5BA1\u6838\u300D\u3002",
      reviewConsensus: "\u5408\u8BAE\u9996\u9009",
      reviewConsensusMine: "\u6309\u4E24\u4F4D\u72EC\u7ACB AI \u8BC4\u5BA1\u7684\u603B\u5206\u5747\u503C\u6392\u5E8F\u7B2C\u4E00",
      reviewRanking: "\u6392\u5E8F\u4E0E\u8BC4\u5206",
      colRank: "\u6392\u540D",
      colIdea: "\u65B9\u6848",
      colSource: "\u6765\u6E90",
      colTotal: "\u603B\u5206\u5747\u503C",
      colTotalDynamic: "\u603B\u5206\u5747\u503C /{max}",
      colFirstHook: "\u73A9\u6CD5\u6E05\u6670",
      colStories: "\u540D\u573A\u9762",
      colReplay: "\u91CD\u73A9",
      colOriginality: "\u539F\u521B",
      colFeasibility: "8 \u5468\u53EF\u884C",
      colWillingness: "\u8BC4\u5BA1\u610F\u613F",
      designerShort: "\u8BBE\u8BA1",
      producerShort: "\u5236\u4F5C",
      willingYes: "\u613F\u610F",
      willingConditional: "\u6709\u6761\u4EF6\u613F\u610F",
      willingNo: "\u4E0D\u613F\u610F",
      scoreSplit: "D {d} / P {p}",
      reviewNotEnabled: "\u672C\u6B21\u8FD0\u884C\u672A\u5F00\u542F AI \u5BA1\u6838\u3002\u9700\u8981\u65F6\u6253\u5F00\u300CAI\u5BA1\u6838\u300D\u5F00\u5173\u518D\u751F\u6210\u3002",
      reviewerDesigner: "\u8BBE\u8BA1\u5E08\u89C6\u89D2",
      reviewerProducer: "\u5236\u4F5C\u4EBA\u89C6\u89D2",
      reviewerDesignerDesc: "\u91CD\u7B2C\u4E00\u5206\u949F\u4F53\u9A8C\u3001\u6D8C\u73B0\u6545\u4E8B\u4E0E\u539F\u521B\u5EA6",
      reviewerProducerDesc: "\u91CD 8 \u5468\u53EF\u884C\u6027\u3001\u6FC0\u52B1\u95ED\u73AF\u4E0E\u7B2C\u4E8C\u5C40\u662F\u5426\u8FD8\u597D\u7B11",
      reviewerDesignerGeneral: "\u8BC4\u5BA1 A \xB7 \u8BBE\u8BA1/\u521B\u610F\u89C6\u89D2",
      reviewerProducerGeneral: "\u8BC4\u5BA1 B \xB7 \u843D\u5730/\u5236\u4F5C\u89C6\u89D2",
      reviewerDesignerGeneralDesc: "\u91CD\u771F\u5B9E\u7528\u6237\u4EF7\u503C\u3001\u539F\u521B\u5DEE\u5F02\u4E0E\u4F53\u9A8C\u5B8C\u6574\u6027",
      reviewerProducerGeneralDesc: "\u91CD\u8D44\u6E90\u8FB9\u754C\u3001\u6267\u884C\u6210\u672C\u3001\u884C\u52A8\u8005\u610F\u613F\u4E0E\u9A8C\u8BC1\u8BBE\u8BA1",
      reviewerPickTopGeneral: "\u6700\u63A8\u8350\u5148\u9A8C\u8BC1",
      reviewerPickSurprisingGeneral: "\u6700\u610F\u5916\u4F46\u7EC6\u60F3\u6709\u9053\u7406",
      reviewerPickOverhypedGeneral: "\u6700\u540D\u4E0D\u526F\u5B9E / \u6700\u8BE5\u6DD8\u6C70",
      reviewerPickTop: "\u6700\u60F3\u7ACB\u523B\u505A\u7070\u76D2",
      reviewerPickSurprising: "\u6700\u610F\u5916\u4F46\u7EC6\u60F3\u6709\u9053\u7406",
      reviewerPickOverhyped: "\u6700\u540D\u4E0D\u526F\u5B9E / \u6700\u8BE5\u6DD8\u6C70",
      reviewerVerdicts: "\u9010\u6761\u8BC4\u5206\u4E0E\u5224\u8BCD",
      resultFiles: "\u4EA7\u7269",
      fileProposals: "\u5E76\u5217\u63D0\u6848",
      fileSummary: "\u65B9\u6848\u62A5\u544A",
      fileReview: "AI \u5BA1\u6838\u62A5\u544A",
      fileRunDir: "\u8FD0\u884C\u76EE\u5F55",
      fileWorkspace: "\u4FDD\u5B58\u5DE5\u4F5C\u533A",
      badgeWithReview: "\u542B AI \u5BA1\u6838",
      tableScrollHint: "\u53EF\u6A2A\u5411\u6EDA\u52A8\u67E5\u770B\u5168\u90E8\u5217",
      resultNext: "\u4E0B\u4E00\u6B65\uFF1A\u7531\u4EBA\u6311 1\u20132 \u6761\u505A\u4E00\u5468\u7070\u76D2\u6216\u7EB8\u9762\u9A8C\u8BC1\uFF1B\u6240\u6709\u65B9\u6848\u5747\u672A\u8BD5\u73A9\uFF0C\u672C\u5DE5\u5177\u4E0D\u5199\u6B63\u5F0F\u8BA1\u5212\u3001\u4E0D\u6784\u6210\u6267\u884C\u6388\u6743\u3002",
      resultNextCreative: "\u4E0B\u4E00\u6B65\uFF1A\u7531\u4EBA\u6311 1\u20132 \u6761\u505A\u4E00\u5468\u5C0F\u8303\u56F4\u9A8C\u8BC1\u6216\u539F\u578B\uFF1B\u6240\u6709\u65B9\u6848\u5747\u672A\u9A8C\u8BC1\uFF0C\u672C\u5DE5\u5177\u4E0D\u5199\u6B63\u5F0F\u8BA1\u5212\u3001\u4E0D\u6784\u6210\u6267\u884C\u6388\u6743\u3002",
      footerNote: "PlanDivergence \u53EA\u751F\u6210\u521B\u610F\u63D0\u6848\u4E0E\u53C2\u8003\u6027\u8BC4\u5BA1\uFF0C\u4E0D\u8BD5\u73A9\u3001\u4E0D\u9A8C\u8BC1\u6548\u679C\u3001\u4E0D\u4FEE\u6539\u4EFB\u4F55\u6B63\u5F0F\u8BA1\u5212\u3002",
      briefChars: "{n} \u5B57",
      openAiReviewTab: "\u67E5\u770B AI \u5BA1\u6838",
      clearCriteria: "\u6E05\u7A7A"
    },
    en: {
      navLabel: "Design lab",
      eyebrow: "PLANDIVERGENCE / MULTI-MODE DESIGN",
      panelTitle: "PlanDivergence multi-mode design workbench",
      panelSubtitle: "Pick a design mode: game design, product/service, brand campaign, content/story, course/learning, or any custom topic. Diverge with Creative four-stage or the game dual-track, or go fast with Direct; turn on AI review if needed. Proposals only \u2014 no formal plan is written.",
      modeLabel: "Design topic",
      modeLabelHint: "The topic sets the example brief and field labels; the generation method sets the process and call count. Switching topic or generation method clears the current result; an edited brief is kept.",
      metaTopic: "Example brief \xB7 Creative or Direct",
      engineLabel: "Generation method",
      engineCreative: "Creative four-stage (4 calls)",
      engineDirect: "Direct single-shot (1 call)",
      engineGameFixed: "Game design always runs the Direct + Creative dual track (5 calls) so a human can compare both.",
      briefKeptNotice: "Your edited brief was kept; click \u201CReset example brief\u201D to load this topic\u2019s example.",
      criteriaNotAppliedHint: "The AI review switch is off: these criteria will not run automatically with this generation. After generating, click \u201CRun AI review on these proposals\u201D in the result to review with the criteria entered at that moment (or the default rubric when empty).",
      modeGame: "Game design",
      modeGameDesc: "Dual track: Direct strong single-shot + Creative four-stage for game mechanics",
      modeProduct: "Product / service design",
      modeProductDesc: "Differentiated concepts and validation paths for products, services or tools",
      modeMarketing: "Brand / campaign",
      modeMarketingDesc: "Events, communications, brand experience and growth mechanics",
      modeContent: "Content / story",
      modeContentDesc: "Editorial formats, stories, short video or content products",
      modeCourse: "Course / learning experience",
      modeCourseDesc: "Courses, learning paths or training experiences",
      modeGeneral: "General / custom",
      modeGeneralDesc: "Anything: process, space, community, work method \u2014 bring your own brief",
      modeDirect: "Quick direct",
      modeDirectDesc: "One strong single-shot call for 2\u20133 different directions, fastest turnaround",
      metaGame: "Dual track \xB7 5 calls \xB7 AI review +2",
      metaCreative: "Creative four-stage \xB7 4 calls \xB7 AI review +2",
      metaDirect: "Direct single-shot \xB7 1 call \xB7 AI review +2",
      briefGame: "Game design brief",
      briefProduct: "Product / service design brief",
      briefMarketing: "Brand / campaign brief",
      briefContent: "Content / story brief",
      briefCourse: "Course / learning experience brief",
      briefGeneral: "Design brief (any topic)",
      briefLabel: "Design brief",
      briefPlaceholder: "Describe the context, target users/participants, goals and hard constraints (time/team/budget), and what you most want to validate\u2026",
      loadExample: "Reset example brief",
      exampleLoaded: "Example brief reset \u2014 edit or generate",
      examplePrefilled: "Example brief prefilled (edit freely) \xB7 no call starts automatically",
      workspaceLabel: "Save to workspace",
      workspaceHint: "Artifacts are written under this workspace\u2019s .plan-divergence/runs directory.",
      workspaceLoading: "Loading workspaces\u2026 please wait.",
      workspaceError: "Could not load workspaces, so the output location is unknown. Refresh the page and try again.",
      workspaceEmpty: "No workspace is available, so the output location is unknown. Open a workspace in DSH first.",
      workspaceRequiredError: "Select a workspace before generating or running AI review.",
      workspaceInvalidError: "The selected workspace is unavailable; choose another one.",
      aiReviewLabel: "AI review",
      aiReviewHint: "When on, generation includes AI review: two independent blind AI reviewers score and rank every proposal using the \u201CAI review criteria\u201D below (or the default rubric when empty); +2 calls. Off by default. You can also generate first, then run AI review on those exact proposals from the result (+2 calls, no regeneration).",
      switchOn: "On",
      switchOff: "Off",
      costNoReview: "Runs 5 model calls (Direct 1 + Creative 4)",
      costWithReview: "Runs 7 model calls (Direct 1 + Creative 4 + AI review 2)",
      costCreative: "Runs 4 model calls (Creative Mode four-stage)",
      costCreativeReview: "Runs 6 model calls (Creative 4 + AI review 2)",
      costDirect: "Runs 1 model call (Direct Mode single-shot)",
      costDirectReview: "Runs 3 model calls (Direct 1 + AI review 2)",
      generate: "Generate playable ideas",
      generateCreative: "Generate proposals",
      generatingBtn: "Generating\u2026",
      generating: "Generating",
      progressTitle: "Generating game design proposals",
      progressDirect: "Direct Mode: one strong single-shot call",
      progressCreative: "Creative Mode: four-stage protocol (4 calls)",
      progressCreativeFour: "Creative Mode: seed \u2192 collide & hybridize \u2192 reality critique \u2192 finalists (4 calls)",
      progressReview: "AI review: 2 independent blind reviewers (2 calls)",
      progressRouteDsh: "DSH model bridge \xB7 {provider} / {model}",
      progressRoute: "Current model route \xB7 {provider} / {model}",
      progressWaiting: "Resolving model route\u2026",
      progressNoteDsh: "Model requests are routed through the DSH host LLM service using the model and credentials you selected in DSH; live request states update below.",
      progressRunningRequest: "running\u2026",
      progressRequestDone: "{ms} ms \xB7 {tokens} tokens",
      progressRequestFailed: "failed: {msg}",
      stageDirect: "Direct single-shot",
      stageSeed: "Creative 1/4 \xB7 seeding",
      stageHybrid: "Creative 2/4 \xB7 hybridizing",
      stageCritique: "Creative 3/4 \xB7 reality critique",
      stageFinalize: "Creative 4/4 \xB7 final polish",
      stageReview: "AI review \xB7 blind scoring",
      progressIndeterminate: "Keep this panel open: leaving or switching sidebar entries cancels this run. Timing depends on the provider; about 5 calls without AI review, 7 with it.",
      progressIndeterminateGeneric: "Keep this panel open: leaving or switching sidebar entries cancels this run. Timing depends on the provider; the final result shows the actual call count.",
      elapsed: "{s}s elapsed",
      cancel: "Cancel generation",
      cancelReview: "Cancel review",
      cancelled: "Generation cancelled; your brief and switch are kept.",
      reviewCancelled: "AI review cancelled; your current proposals are kept.",
      statusStarted: "Generation started. Keep this panel open.",
      statusCompleted: "Done: {direct} Direct proposals + {creative} Creative proposals.",
      statusCompletedReview: "Done: {direct} Direct proposals + {creative} Creative proposals, with AI review.",
      statusCompletedCreative: "Done: {n} proposals.",
      statusCompletedCreativeReview: "Done: {n} proposals, with AI review.",
      statusFailed: "Generation did not finish.",
      statusReviewStarted: "AI review started for the current proposals.",
      statusReviewCompleted: "AI review complete; consensus pick {title}.",
      statusReviewFailed: "AI review did not finish; current proposals are kept.",
      errorTitle: "Generation did not finish",
      emptyBrief: "Please write a brief for the current mode first.",
      networkError: "Could not reach the plugin host. Check that PlanDivergence is running and try again.",
      retry: "Try again",
      mockWarning: "Offline Mock: this output only demonstrates the flow and UI structure; it does not represent real model creativity or review quality.",
      realBadge: "Model generated",
      mockBadge: "Offline Mock",
      resultMeta: "{provider} / {model} \xB7 {requests} total calls \xB7 run {runId}",
      tabsAria: "Result views",
      tabsProposals: "Playable ideas",
      tabsCreative: "Proposals",
      tabsReview: "AI review",
      directTrack: "Track A \xB7 Direct Mode (one strong single-shot)",
      creativeTrack: "Track B \xB7 Creative Mode (four-stage protocol)",
      directHeading: "Direct Mode \xB7 one strong single-shot",
      creativeHeading: "Creative Mode \xB7 four-stage protocol",
      processSeeds: "{n} seeds",
      processHybrids: "{n} hybrid directions",
      processCritiques: "{n} critiques",
      defaultAnswerTitle: "Default-answer bullseye (the obvious answer seeds try to escape)",
      badgeDirect: "Direct single-shot",
      badgeCreative: "Creative four-stage",
      badgeDual: "Direct + Creative dual track",
      finalistCount: "{n} ideas",
      sourceDirect: "Direct",
      sourceCreative: "Creative",
      sectionOneLine: "One-line pitch",
      sectionMechanism: "How it works",
      sectionNovelty: "Core novelty",
      sectionSelfInterest: "Why key actors take part",
      sectionFeedback: "Core feedback loop",
      sectionTest: "One-week minimal validation",
      sectionFail: "Failure criteria",
      sectionRisk: "Biggest risk",
      sectionMore: "One-week test, failure criteria and biggest risk",
      reviewTitle: "AI review result",
      reviewNote: "AI review is a blind text-only assessment, not a human playtest. Scores are for comparison only and never replace a greybox test.",
      reviewMockNote: "These scores are offline Mock examples that only demonstrate the flow \u2014 not real model review quality.",
      reviewScaleNote: "When \u201CAI review criteria\u201D is left empty, the default rubric applies: game design uses the five game dimensions (assuming a 2-person, 8-week, \u2264\xA520,000 greybox with placeholder art); other modes use the generic design five (goal fit, originality, feasibility, actor incentive, validation clarity). When you enter custom criteria, AI reviewers score strictly against your criteria.",
      reviewCriteriaLabel: "AI review criteria (optional, one per line)",
      reviewCriteriaPlaceholder: "Leave empty for the default rubric, or write your own, e.g.:\nUser value: does it solve a real, frequent pain point?\nCost to test: can a testable prototype be built in one week?\nOriginality: is it just a reskin or jargon?",
      reviewCriteriaHint: "One criterion per line, up to 8; each is scored as an integer 0\u201310 and the total is their sum. Use \u201CName: description\u201D or just a name.",
      reviewCriteriaTooMany: "Custom AI review criteria support at most 8 lines; merge or shorten them before generating or reviewing.",
      reviewCriteriaSourceCustom: "Rubric: {n} user-defined criteria",
      reviewCriteriaSourceGeneral: "Rubric: generic design default five",
      reviewCriteriaSourceGame: "Rubric: game design default five",
      reviewLanguageNote: "AI reviewer prompts and verdicts are currently produced in Chinese.",
      reviewOptionalTitle: "Optional: AI review",
      reviewOptionalHint: "These proposals have not been reviewed. You can review this exact set only: two independent blind AI reviewers score and rank them using the \u201CAI review criteria\u201D entered at the moment you click (or the current default rubric when empty), +2 calls, without regenerating proposals.",
      runReview: "Run AI review on these proposals (+2 calls)",
      reviewRunning: "Running AI review (2 reviewers, 2 calls)\u2026",
      reviewFailedTitle: "AI review did not finish",
      reviewFailedRetry: "Your proposals are kept; you can retry AI review on them later.",
      reviewFailedInline: "AI review did not finish: {msg}. The proposals are ready \u2014 retry \u201CRun AI review on these proposals\u201D below.",
      reviewConsensus: "Consensus pick",
      reviewConsensusMine: "Ranked first by mean total score across the two independent blind AI reviewers",
      reviewRanking: "Ranking and scores",
      colRank: "Rank",
      colIdea: "Idea",
      colSource: "Source",
      colTotal: "Mean total",
      colTotalDynamic: "Mean total /{max}",
      colFirstHook: "First-minute hook",
      colStories: "Story moments",
      colReplay: "Replay depth",
      colOriginality: "Originality",
      colFeasibility: "8-week feasibility",
      colWillingness: "Reviewer willingness",
      designerShort: "D",
      producerShort: "P",
      willingYes: "Willing",
      willingConditional: "Conditional",
      willingNo: "Not willing",
      scoreSplit: "D {d} / P {p}",
      reviewNotEnabled: "AI review was not enabled for this run. Turn on the AI review switch and generate again if needed.",
      reviewerDesigner: "Design director view",
      reviewerProducer: "Producer view",
      reviewerDesignerDesc: "First-minute fun, emergent story moments and originality",
      reviewerProducerDesc: "8-week feasibility, incentive loops and whether round two still lands",
      reviewerDesignerGeneral: "Reviewer A \xB7 design / creative view",
      reviewerProducerGeneral: "Reviewer B \xB7 delivery / producer view",
      reviewerDesignerGeneralDesc: "Real user value, originality and completeness of experience",
      reviewerProducerGeneralDesc: "Resource limits, delivery cost, actor incentives and validation design",
      reviewerPickTopGeneral: "Validate this first",
      reviewerPickSurprisingGeneral: "Most surprising but defensible",
      reviewerPickOverhypedGeneral: "Most overhyped / first to drop",
      reviewerPickTop: "Greybox this first",
      reviewerPickSurprising: "Most surprising but defensible",
      reviewerPickOverhyped: "Most overhyped / first to drop",
      reviewerVerdicts: "Per-idea scores and verdicts",
      resultFiles: "Artifacts",
      fileProposals: "Side-by-side proposals",
      fileSummary: "Proposal report",
      fileReview: "AI review report",
      fileRunDir: "Run directory",
      fileWorkspace: "Workspace",
      badgeWithReview: "AI review included",
      tableScrollHint: "Scroll horizontally to see all columns",
      resultNext: "Next: pick 1\u20132 ideas for a one-week greybox or paper test. All proposals are untested; this tool never writes a formal plan or grants execution authority.",
      resultNextCreative: "Next: pick 1\u20132 proposals for a one-week small validation or prototype. All proposals are unverified; this tool never writes a formal plan or grants execution authority.",
      footerNote: "PlanDivergence only generates creative proposals and reference reviews. It does not playtest, validate outcomes or modify any formal plan.",
      briefChars: "{n} characters",
      openAiReviewTab: "Open AI review",
      clearCriteria: "Clear"
    }
  };
  var CSS = [
    ".pd-root{box-sizing:border-box;flex:1 1 0%;min-height:0;height:100%;width:100%;max-width:1040px;margin:0 auto;padding:28px 28px 44px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:14px;line-height:1.65;}",
    ".pd-root *{box-sizing:border-box;}",
    ".pd-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}",
    ".pd-header{padding:4px 0 20px;border-bottom:1px solid var(--dsw-alias-border-l1);margin-bottom:20px;}",
    ".pd-eyebrow{font-size:11px;letter-spacing:.12em;font-weight:650;color:var(--dsw-alias-label-tertiary);margin-bottom:8px;}",
    ".pd-title{font-size:24px;line-height:1.25;font-weight:680;margin:0 0 8px;color:var(--dsw-alias-label-primary);}",
    ".pd-subtitle{margin:0;color:var(--dsw-alias-label-secondary);max-width:780px;}",
    ".pd-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:20px;margin-bottom:18px;container-type:inline-size;}",
    ".pd-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px;}",
    ".pd-mode{appearance:none;text-align:left;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:10px;padding:10px 11px;cursor:pointer;font:inherit;display:flex;flex-direction:column;gap:4px;min-height:86px;}",
    ".pd-mode:hover{background:var(--dsw-alias-interactive-bg-hover);}",
    ".pd-mode.is-active{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}",
    ".pd-mode:disabled{opacity:.6;cursor:not-allowed;}",
    ".pd-mode:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}",
    ".pd-mode-name{font-weight:660;font-size:13.5px;line-height:1.35;}",
    ".pd-mode-desc{font-size:11.5px;line-height:1.45;color:var(--dsw-alias-label-secondary);font-weight:400;}",
    ".pd-mode-meta{font-size:10.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary);margin-top:auto;padding-top:2px;}",
    ".pd-engine{margin-top:12px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);}",
    ".pd-engine-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}",
    ".pd-engine-group{display:flex;gap:6px;flex-wrap:wrap;}",
    ".pd-engine-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 10px;font:inherit;font-size:12.5px;font-weight:560;cursor:pointer;}",
    ".pd-engine-btn:hover{background:var(--dsw-alias-interactive-bg-hover);}",
    ".pd-engine-btn.is-active{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);color:var(--dsw-alias-brand-primary);}",
    ".pd-engine-btn:disabled{opacity:.6;cursor:not-allowed;}",
    ".pd-engine-btn:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}",
    ".pd-field-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;}",
    ".pd-field-head .pd-label{flex:0 0 auto;white-space:nowrap;}",
    ".pd-label{font-weight:620;color:var(--dsw-alias-label-primary);}",
    ".pd-link{appearance:none;border:0;background:transparent;color:var(--dsw-alias-brand-primary);cursor:pointer;font:inherit;font-size:13px;padding:3px 4px;border-radius:6px;}",
    ".pd-link:hover{text-decoration:underline;}",
    ".pd-link:disabled,.pd-select:disabled{opacity:.5;cursor:not-allowed;text-decoration:none;}",
    ".pd-link:focus-visible,.pd-btn:focus-visible,.pd-switch:focus-visible,.pd-tab:focus-visible,.pd-select:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}",
    ".pd-textarea{width:100%;resize:vertical;min-height:190px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px 13px;font:inherit;line-height:1.65;}",
    ".pd-textarea:focus{outline:2px solid var(--dsw-focus-ring-color);outline-offset:1px;border-color:var(--dsw-alias-brand-primary);}",
    ".pd-textarea::placeholder{color:var(--dsw-alias-label-tertiary);}",
    ".pd-textarea:disabled{opacity:.65;cursor:not-allowed;}",
    ".pd-counter{font-size:12px;color:var(--dsw-alias-label-tertiary);text-align:right;margin-top:4px;}",
    ".pd-counter.is-warning{color:var(--dsw-alias-state-warn-primary);}",
    ".pd-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px;}",
    ".pd-select{min-width:0;flex:1 1 220px;max-width:100%;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:7px 10px;font:inherit;font-size:13px;}",
    ".pd-hint{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.55;}",
    ".pd-hint.is-warning{color:var(--dsw-alias-state-warn-primary);}",
    ".pd-switch-row{display:flex;gap:12px;align-items:flex-start;margin-top:18px;padding-top:16px;border-top:1px solid var(--dsw-alias-border-l1);}",
    ".pd-switch{position:relative;flex:0 0 auto;width:40px;height:23px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);cursor:pointer;padding:0;transition:background .15s ease,border-color .15s ease;}",
    ".pd-switch.is-on{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);}",
    ".pd-switch:disabled{opacity:.55;cursor:not-allowed;}",
    ".pd-switch-thumb{position:absolute;top:2px;left:2px;width:17px;height:17px;border-radius:50%;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);transition:transform .15s ease;}",
    ".pd-switch.is-on .pd-switch-thumb{transform:translateX(17px);border-color:var(--dsw-alias-bg-base);}",
    ".pd-switch-copy{min-width:0;}",
    ".pd-criteria{margin-top:12px;padding:12px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);}",
    ".pd-criteria-head{display:flex;justify-content:space-between;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:6px;}",
    ".pd-criteria .pd-textarea{min-height:96px;font-size:13px;}",
    ".pd-switch-label{display:inline-block;font-weight:650;color:var(--dsw-alias-label-primary);cursor:pointer;margin-bottom:2px;}",
    ".pd-switch-state{margin-left:6px;font-size:12px;font-weight:520;color:var(--dsw-alias-label-secondary);}",
    ".pd-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:18px;}",
    ".pd-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:9px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;}",
    ".pd-btn:hover{background:var(--dsw-alias-interactive-bg-hover);}",
    ".pd-btn-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}",
    ".pd-btn-primary:hover{background:var(--dsw-alias-interactive-bg-hover);}",
    ".pd-btn:disabled{opacity:.55;cursor:not-allowed;}",
    ".pd-btn-small{padding:5px 10px;font-size:12.5px;border-radius:7px;}",
    ".pd-progress{margin-top:16px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);}",
    ".pd-progressbar{height:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);overflow:hidden;margin-bottom:10px;}",
    ".pd-progressbar > span{display:block;width:38%;height:100%;border-radius:inherit;background:var(--dsw-alias-brand-primary);animation:pd-slide 1.15s ease-in-out infinite;}",
    "@keyframes pd-slide{0%{transform:translateX(-110%);}100%{transform:translateX(300%);}}",
    "@media (prefers-reduced-motion: reduce){.pd-progressbar > span{animation:none;width:100%;opacity:.65;}}",
    ".pd-progress-list{display:flex;flex-direction:column;gap:2px;font-size:13px;color:var(--dsw-alias-label-secondary);margin-bottom:6px;}",
    '.pd-progress-item::before{content:"\u2192 ";color:var(--dsw-alias-label-tertiary);}',
    ".pd-progress-foot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--dsw-alias-label-tertiary);}",
    ".pd-live{margin-top:8px;padding-top:8px;border-top:1px dashed var(--dsw-alias-border-l1);}",
    ".pd-live-route{margin:0 0 3px;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary);}",
    ".pd-live-list{display:flex;flex-direction:column;gap:3px;margin-top:5px;font-size:12.5px;color:var(--dsw-alias-label-secondary);}",
    ".pd-live-row{display:flex;gap:10px;justify-content:space-between;align-items:baseline;}",
    ".pd-live-task{min-width:0;overflow-wrap:anywhere;}",
    ".pd-live-detail{flex-shrink:0;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary);}",
    ".pd-error{margin-top:16px;padding:12px 14px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary);}",
    ".pd-error strong{display:block;font-weight:650;margin-bottom:3px;}",
    ".pd-error p{margin:0;font-size:13px;white-space:pre-wrap;word-break:break-word;}",
    ".pd-result{border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;}",
    ".pd-result-head{padding:18px 20px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);}",
    ".pd-result-title-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;}",
    ".pd-result-title{font-size:17px;font-weight:680;margin:0;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}",
    ".pd-result-title:focus{outline:none;}",
    ".pd-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.5;white-space:nowrap;}",
    ".pd-badge.is-accent{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}",
    ".pd-mock{margin:12px 20px 0;padding:9px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12.5px;}",
    ".pd-tabs{display:flex;gap:4px;padding:0 20px;border-bottom:1px solid var(--dsw-alias-border-l1);align-items:center;}",
    ".pd-tab{appearance:none;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-weight:600;padding:11px 10px 9px;cursor:pointer;}",
    ".pd-tab:hover{color:var(--dsw-alias-label-primary);}",
    ".pd-tab.is-active{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-brand-primary);}",
    ".pd-tab:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:-3px;}",
    ".pd-body{padding:20px;container-type:inline-size;}",
    ".pd-track{margin-bottom:26px;}",
    ".pd-track:last-child{margin-bottom:0;}",
    ".pd-track-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;}",
    ".pd-track-title{font-size:15px;font-weight:680;margin:0;color:var(--dsw-alias-label-primary);}",
    ".pd-ideas{display:flex;flex-direction:column;gap:14px;}",
    ".pd-process{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;}",
    ".pd-process-item{font-size:12px;padding:2px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);}",
    ".pd-default-answer{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);padding:12px 14px;margin-bottom:16px;font-size:13px;color:var(--dsw-alias-label-secondary);}",
    ".pd-default-answer strong{display:block;color:var(--dsw-alias-label-primary);margin-bottom:3px;}",
    ".pd-default-answer p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;}",
    ".pd-idea{border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-base);padding:16px 17px;}",
    ".pd-idea-head{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap;margin-bottom:4px;}",
    ".pd-idea-title{font-size:16px;font-weight:680;margin:0;color:var(--dsw-alias-label-primary);}",
    ".pd-idea-id{font-size:11.5px;font-weight:650;color:var(--dsw-alias-label-tertiary);letter-spacing:.04em;}",
    ".pd-oneline{margin:0 0 13px;color:var(--dsw-alias-label-primary);font-size:14px;font-weight:560;}",
    ".pd-section{margin-top:12px;}",
    ".pd-section-label{display:block;margin-bottom:3px;font-size:11.5px;font-weight:650;letter-spacing:.05em;color:var(--dsw-alias-label-tertiary);}",
    ".pd-section-text{margin:0;color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow-wrap:anywhere;}",
    ".pd-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 18px;margin-top:12px;}",
    ".pd-details{margin-top:14px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:10px;}",
    ".pd-details summary{cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:580;list-style-position:inside;border-radius:5px;}",
    ".pd-details summary:hover{color:var(--dsw-alias-label-primary);}",
    ".pd-details summary:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}",
    ".pd-details-body{padding-top:6px;}",
    ".pd-review-banner{border:1px solid var(--dsw-alias-border-l2);border-radius:11px;background:var(--dsw-alias-bg-layer-2);padding:14px 16px;margin-bottom:16px;}",
    ".pd-review-banner.is-pick{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary-soft);}",
    ".pd-review-kicker{font-size:11.5px;font-weight:650;letter-spacing:.06em;color:var(--dsw-alias-label-tertiary);margin-bottom:3px;}",
    ".pd-review-pick{font-size:17px;font-weight:700;margin:0 0 2px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}",
    ".pd-review-note{font-size:12.5px;color:var(--dsw-alias-label-secondary);margin:0;}",
    ".pd-table-wrap{overflow-x:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);margin-bottom:20px;}",
    ".pd-table-wrap:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px;}",
    ".pd-table{border-collapse:collapse;width:100%;min-width:840px;font-size:13px;}",
    ".pd-table th,.pd-table td{padding:9px 10px;border-bottom:1px solid var(--dsw-alias-border-l1);text-align:left;vertical-align:top;}",
    ".pd-table tr:last-child td{border-bottom:0;}",
    ".pd-table thead th{font-size:11.5px;font-weight:650;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);white-space:nowrap;}",
    ".pd-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}",
    ".pd-idea-cell strong{display:block;font-weight:620;color:var(--dsw-alias-label-primary);}",
    ".pd-idea-cell span{display:block;font-size:11.5px;color:var(--dsw-alias-label-tertiary);}",
    ".pd-will{display:flex;flex-direction:column;gap:2px;font-size:12px;white-space:nowrap;}",
    ".pd-reviewers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;}",
    ".pd-reviewer{border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-base);padding:15px 16px;}",
    ".pd-reviewer-head{margin-bottom:10px;}",
    ".pd-reviewer-title{font-size:14.5px;font-weight:680;margin:0 0 2px;color:var(--dsw-alias-label-primary);}",
    ".pd-reviewer-picks{display:flex;flex-direction:column;gap:4px;padding:9px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);margin-bottom:11px;font-size:12.5px;}",
    ".pd-reviewer-pick-label{color:var(--dsw-alias-label-tertiary);margin-right:4px;}",
    ".pd-verdict-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;}",
    ".pd-verdict{border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px;}",
    ".pd-verdict:first-child{border-top:0;padding-top:0;}",
    ".pd-verdict-head{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline;font-size:12.5px;font-weight:640;color:var(--dsw-alias-label-primary);}",
    ".pd-verdict-score{color:var(--dsw-alias-label-tertiary);font-weight:520;font-variant-numeric:tabular-nums;}",
    ".pd-verdict-text{margin:3px 0 0;color:var(--dsw-alias-label-secondary);font-size:12.5px;}",
    ".pd-files{display:flex;flex-direction:column;gap:6px;margin-top:18px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1);font-size:12.5px;}",
    ".pd-file-row{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline;}",
    ".pd-file-label{min-width:78px;color:var(--dsw-alias-label-tertiary);}",
    '.pd-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;font-size:12px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;}',
    ".pd-next{margin:12px 20px 18px;padding-top:12px;border-top:1px solid var(--dsw-alias-border-l1);font-size:12.5px;color:var(--dsw-alias-label-secondary);}",
    ".pd-footer{margin-top:16px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.6;}",
    ".pd-review-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px;}",
    "@container (max-width: 700px){.pd-grid2,.pd-reviewers{grid-template-columns:1fr;}}",
    "@container (max-width: 700px){.pd-modes{grid-template-columns:repeat(2,minmax(0,1fr));}}",
    "@container (max-width: 460px){.pd-modes{grid-template-columns:1fr;}}",
    "@media (max-width: 720px){.pd-root{padding:18px 14px 44px;}.pd-title{font-size:21px;}.pd-card{padding:15px;}.pd-body{padding:15px;}.pd-grid2,.pd-reviewers{grid-template-columns:1fr;}.pd-result-head{padding:15px 15px 12px;}.pd-tabs{padding:0 12px;}.pd-mock{margin:10px 15px 0;}.pd-next{margin:10px 15px 15px;}.pd-idea{padding:13px;}}"
  ].join("\n");

  // src/dsh-plugin/client/helpers.js
  function topicById(id) {
    return TOPICS.find((m) => m.id === id) || TOPICS[0];
  }
  function exampleForMode(topicId, ctx) {
    const topic = topicById(topicId);
    const set = EXAMPLES[topic.exampleKey] || EXAMPLES.general;
    return localeIdOf(ctx).startsWith("en") ? set.en : set.zh;
  }
  function localeIdOf(ctx) {
    try {
      const snap = ctx.locale && typeof ctx.locale.getLocale === "function" ? ctx.locale.getLocale() : ctx.locale && typeof ctx.locale.getSnapshot === "function" ? ctx.locale.getSnapshot() : null;
      const rawValue = snap && (snap.active !== void 0 ? snap.active : snap.locale || snap.id || snap.lang || snap.current);
      const value = rawValue && typeof rawValue === "object" ? rawValue.id || rawValue.locale || rawValue.active || "" : rawValue;
      return typeof value === "string" && value ? value.toLowerCase() : "zh";
    } catch {
      return "zh";
    }
  }
  function exampleFor(modeId, ctx) {
    return exampleForMode(modeId, ctx);
  }
  function friendlyError(err, t) {
    const message = err && err.message ? String(err.message) : "";
    if (!message || /Failed to fetch|NetworkError|Load failed|fetch failed|ERR_NETWORK|network error/i.test(message)) return t("networkError");
    if (/GAME_HTTP_WORKSPACE_INVALID|CREATIVE_HTTP_WORKSPACE_INVALID/.test(message)) return t("workspaceInvalidError");
    if (/GAME_HTTP_WORKSPACE_REQUIRED|CREATIVE_HTTP_WORKSPACE_REQUIRED/.test(message)) return t("workspaceRequiredError");
    if (/GAME_HTTP_BRIEF_REQUIRED|CREATIVE_HTTP_BRIEF_REQUIRED/.test(message)) return t("emptyBrief");
    const stripped = message.replace(/^(?:GAME|CREATIVE)_[A-Z0-9_]+:\s*/, "");
    return stripped || message;
  }
  function modelTaskLabel(task, t) {
    switch (String(task || "")) {
      case "creative:direct":
        return t("stageDirect");
      case "creative:seed":
        return t("stageSeed");
      case "creative:hybrid":
        return t("stageHybrid");
      case "creative:critique":
        return t("stageCritique");
      case "creative:finalize":
        return t("stageFinalize");
      case "creative:game_review":
        return t("stageReview");
      default:
        return String(task || t("progressTitle"));
    }
  }
  function willingnessLabel(value, t) {
    if (value === "\u613F\u610F") return t("willingYes");
    if (value === "\u6709\u6761\u4EF6\u613F\u610F") return t("willingConditional");
    if (value === "\u4E0D\u613F\u610F") return t("willingNo");
    return value || "\u2014";
  }

  // src/dsh-plugin/client.js
  window.__ModuleLoader__.load({
    id: "dsh-plan-divergence",
    factory(require2) {
      const React = require2("react");
      const h = React.createElement;
      const { useState, useEffect, useRef } = React;
      const NS = "plan-divergence";
      const ROUTE = "api/plan-divergence/game";
      function useT(ctx) {
        const [, setVersion] = useState(0);
        useEffect(() => {
          if (!ctx.locale || typeof ctx.locale.subscribe !== "function") return void 0;
          const dispose = ctx.locale.subscribe(() => setVersion((v) => v + 1));
          return typeof dispose === "function" ? dispose : void 0;
        }, [ctx]);
        let bound = null;
        try {
          bound = ctx.locale && typeof ctx.locale.bind === "function" ? ctx.locale.bind(NS) : null;
        } catch {
          bound = null;
        }
        return (key, vars) => {
          let text = key;
          if (bound) {
            try {
              text = bound(key);
            } catch {
              text = key;
            }
          }
          if (typeof text !== "string") text = key;
          if (vars) {
            for (const k of Object.keys(vars)) text = text.split("{" + k + "}").join(String(vars[k]));
          }
          return text;
        };
      }
      async function readNdjsonResponse(response, onEvent) {
        if (!response.ok) {
          let raw = "";
          try {
            raw = await response.text();
          } catch {
            raw = "";
          }
          let payload = null;
          try {
            payload = raw ? JSON.parse(raw) : null;
          } catch {
            payload = null;
          }
          const message = payload && (payload.summary || payload.data && payload.data.error && payload.data.error.message) || raw || "HTTP " + response.status;
          throw new Error(message);
        }
        if (!response.body || typeof response.body.getReader !== "function") {
          const raw = await response.text();
          const payload = raw ? JSON.parse(raw) : null;
          return payload && payload.type === "result" ? payload.payload : payload;
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let resultPayload = null;
        let streamError = null;
        const handleLine = (line) => {
          const trimmed = line.trim();
          if (!trimmed) return;
          let event;
          try {
            event = JSON.parse(trimmed);
          } catch {
            throw new Error("\u6A21\u578B\u8BF7\u6C42\u6D41\u8FD4\u56DE\u4E86\u65E0\u6CD5\u89E3\u6790\u7684\u6570\u636E\u3002");
          }
          if (!event || typeof event !== "object") return;
          if (event.type === "result") {
            resultPayload = event.payload !== void 0 ? event.payload : event;
            return;
          }
          if (event.type === "error") {
            const msg = event.summary || event.data && event.data.error && event.data.error.message || "\u6A21\u578B\u8BF7\u6C42\u672A\u5B8C\u6210";
            streamError = new Error(msg);
            return;
          }
          onEvent(event);
        };
        for (; ; ) {
          const chunk = await reader.read();
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline >= 0) {
            handleLine(buffer.slice(0, newline));
            buffer = buffer.slice(newline + 1);
            newline = buffer.indexOf("\n");
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) handleLine(buffer);
        if (streamError) throw streamError;
        return resultPayload;
      }
      function LiveProgress(props) {
        const t = props.t;
        const route = props.route;
        const events = Array.isArray(props.events) ? props.events : [];
        const routeText = route ? route.via === "dsh" ? t("progressRouteDsh", { provider: route.upstreamProvider || route.provider || "\u2014", model: route.upstreamModel || route.model || "\u2014" }) : t("progressRoute", { provider: route.provider || "\u2014", model: route.model || "\u2014" }) : t("progressWaiting");
        return h(
          "div",
          { className: "pd-live" },
          h("p", { className: "pd-live-route" }, routeText),
          route && route.via === "dsh" ? h("p", { className: "pd-hint", style: { margin: "0" } }, t("progressNoteDsh")) : null,
          events.length > 0 ? h("div", { className: "pd-live-list", role: "status", "aria-live": "polite" }, events.slice(-8).map((ev, i) => {
            const usage = ev.usage || {};
            let tokens = null;
            if (typeof usage.totalTokens === "number") tokens = usage.totalTokens;
            else if (typeof usage.inputTokens === "number" || typeof usage.outputTokens === "number") tokens = (usage.inputTokens || 0) + (usage.outputTokens || 0);
            let detail = "";
            if (ev.state === "running") detail = t("progressRunningRequest");
            else if (ev.state === "failed") detail = t("progressRequestFailed", { msg: String(ev.error && (ev.error.message || ev.error.code) || "error").slice(0, 120) });
            else detail = t("progressRequestDone", { ms: typeof ev.latencyMs === "number" ? ev.latencyMs : "\u2014", tokens: tokens === null ? "\u2014" : tokens });
            const key = ev.key || (ev.requestId || "") + ":" + (ev.sequence === void 0 ? i : ev.sequence);
            return h(
              "div",
              { className: "pd-live-row", key },
              h("span", { className: "pd-live-task" }, "#" + (ev.sequence === void 0 ? i + 1 : ev.sequence) + " \xB7 " + modelTaskLabel(ev.task, t)),
              h("span", { className: "pd-live-detail" }, detail)
            );
          })) : null
        );
      }
      function PanelIcon(props) {
        const size = props && typeof props.size === "number" ? props.size : 20;
        const active = Boolean(props && props.active);
        return h(
          "svg",
          {
            viewBox: "0 0 24 24",
            width: size,
            height: size,
            fill: "none",
            stroke: "currentColor",
            strokeWidth: active ? 1.9 : 1.6,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            "aria-hidden": true,
            style: { display: "block", opacity: active ? 1 : 0.88 }
          },
          h("rect", { x: 3.2, y: 9.4, width: 11.4, height: 11.4, rx: 2.4 }),
          h("circle", { cx: 6.6, cy: 12.8, r: 0.9, fill: "currentColor", stroke: "none" }),
          h("circle", { cx: 11.2, cy: 12.8, r: 0.9, fill: "currentColor", stroke: "none" }),
          h("circle", { cx: 6.6, cy: 17.4, r: 0.9, fill: "currentColor", stroke: "none" }),
          h("circle", { cx: 11.2, cy: 17.4, r: 0.9, fill: "currentColor", stroke: "none" }),
          h("rect", { x: 11.6, y: 3.4, width: 9.2, height: 9.2, rx: 2.2 }),
          h("circle", { cx: 14.5, cy: 6.3, r: 0.85, fill: "currentColor", stroke: "none" }),
          h("circle", { cx: 18, cy: 6.3, r: 0.85, fill: "currentColor", stroke: "none" }),
          h("circle", { cx: 16.25, cy: 8, r: 0.85, fill: "currentColor", stroke: "none" }),
          h("circle", { cx: 14.5, cy: 9.7, r: 0.85, fill: "currentColor", stroke: "none" }),
          h("circle", { cx: 18, cy: 9.7, r: 0.85, fill: "currentColor", stroke: "none" })
        );
      }
      function Section(props) {
        return h(
          "div",
          { className: props.className || "pd-section" },
          props.label ? h("span", { className: "pd-section-label" }, props.label) : null,
          props.children
        );
      }
      function SourceBadge(props) {
        return h("span", { className: "pd-badge" + (props.arm === "creative" ? " is-accent" : "") }, props.label);
      }
      function IdeaCard(props) {
        const f = props.finalist;
        const t = props.t;
        return h(
          "article",
          { className: "pd-idea" },
          h(
            "div",
            { className: "pd-idea-head" },
            h("h3", { className: "pd-idea-title" }, f.title),
            h("span", { className: "pd-idea-id" }, f.id)
          ),
          h("p", { className: "pd-oneline" }, f.oneLine),
          h(Section, { label: t("sectionMechanism") }, h("p", { className: "pd-section-text" }, f.mechanism)),
          h(
            "div",
            { className: "pd-grid2" },
            h(Section, { label: t("sectionNovelty") }, h("p", { className: "pd-section-text" }, f.novelty)),
            h(Section, { label: t("sectionSelfInterest") }, h("p", { className: "pd-section-text" }, f.keyActorSelfInterest)),
            h(Section, { label: t("sectionFeedback") }, h("p", { className: "pd-section-text" }, f.feedbackLoop))
          ),
          h(
            "details",
            { className: "pd-details" },
            h("summary", null, t("sectionMore")),
            h(
              "div",
              { className: "pd-details-body" },
              h(Section, { label: t("sectionTest") }, h("p", { className: "pd-section-text" }, f.oneWeekTest)),
              h(Section, { label: t("sectionFail") }, h("p", { className: "pd-section-text" }, f.failureCriteria)),
              h(Section, { label: t("sectionRisk") }, h("p", { className: "pd-section-text" }, f.maxRisk))
            )
          )
        );
      }
      function ProposalsView(props) {
        const data = props.data;
        const t = props.t;
        const direct = data.tracks && data.tracks.direct ? data.tracks.direct.finalists : [];
        const creative = data.tracks && data.tracks.creative ? data.tracks.creative.finalists : [];
        return h(
          "div",
          { className: "pd-body" },
          props.banner || null,
          h(
            "section",
            { className: "pd-track" },
            h(
              "div",
              { className: "pd-track-head" },
              h("h2", { className: "pd-track-title" }, t("directTrack")),
              h(SourceBadge, { arm: "direct", label: t("sourceDirect") }),
              h("span", { className: "pd-badge" }, t("finalistCount", { n: direct.length }))
            ),
            h("div", { className: "pd-ideas" }, direct.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))
          ),
          h(
            "section",
            { className: "pd-track" },
            h(
              "div",
              { className: "pd-track-head" },
              h("h2", { className: "pd-track-title" }, t("creativeTrack")),
              h(SourceBadge, { arm: "creative", label: t("sourceCreative") }),
              h("span", { className: "pd-badge" }, t("finalistCount", { n: creative.length }))
            ),
            h("div", { className: "pd-ideas" }, creative.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))
          )
        );
      }
      function Willingness(props) {
        const w = props.willingness || {};
        const t = props.t;
        const game = props.game !== false;
        const titleD = game ? t("reviewerDesigner") : t("reviewerDesignerGeneral");
        const titleP = game ? t("reviewerProducer") : t("reviewerProducerGeneral");
        return h(
          "div",
          { className: "pd-will" },
          h("span", { title: titleD }, (game ? t("designerShort") : "A") + " \xB7 " + willingnessLabel(w.designer, t)),
          h("span", { title: titleP }, (game ? t("producerShort") : "B") + " \xB7 " + willingnessLabel(w.producer, t))
        );
      }
      function ReviewView(props) {
        const review = props.review;
        const t = props.t;
        const rubric = review.rubric && Array.isArray(review.rubric.criteria) && review.rubric.criteria.length > 0 ? review.rubric : { preset: "game-default", domain: "game", criteria: [
          { id: "firstHook", label: t("colFirstHook") },
          { id: "emergentStories", label: t("colStories") },
          { id: "replayDepth", label: t("colReplay") },
          { id: "originality", label: t("colOriginality") },
          { id: "feasibility", label: t("colFeasibility") }
        ] };
        const criteria = rubric.criteria;
        const totalMax = typeof review.totalMax === "number" ? review.totalMax : criteria.length * 10;
        const gameDomain = (review.domain || rubric.domain) === "game";
        const isCustom = rubric.preset === "custom";
        const aggregates = Array.isArray(review.aggregates) ? review.aggregates : [];
        const reviewers = Array.isArray(review.reviewers) ? review.reviewers : [];
        const titleOf = (id) => {
          const a = aggregates.find((x) => x.candidateId === id);
          return a ? a.title : id;
        };
        const criteriaSourceText = isCustom ? t("reviewCriteriaSourceCustom", { n: criteria.length }) + " \u2014 " + criteria.map((c) => c.label).join(" \xB7 ") : rubric.preset === "general-default" ? t("reviewCriteriaSourceGeneral") : t("reviewCriteriaSourceGame");
        const reviewerTitle = (r) => gameDomain ? r.reviewer === "designer" ? t("reviewerDesigner") : t("reviewerProducer") : r.reviewer === "designer" ? t("reviewerDesignerGeneral") : t("reviewerProducerGeneral");
        const reviewerDesc = (r) => gameDomain ? r.reviewer === "designer" ? t("reviewerDesignerDesc") : t("reviewerProducerDesc") : r.reviewer === "designer" ? t("reviewerDesignerGeneralDesc") : t("reviewerProducerGeneralDesc");
        const pickTopKey = gameDomain ? "reviewerPickTop" : "reviewerPickTopGeneral";
        const pickSurprisingKey = gameDomain ? "reviewerPickSurprising" : "reviewerPickSurprisingGeneral";
        const pickOverhypedKey = gameDomain ? "reviewerPickOverhyped" : "reviewerPickOverhypedGeneral";
        return h(
          "div",
          { className: "pd-body" },
          h(
            "div",
            { className: "pd-review-banner is-pick" },
            h("div", { className: "pd-review-kicker" }, t("reviewConsensus")),
            h("p", { className: "pd-review-pick" }, review.topPick + " \xB7 " + review.topPickTitle),
            h("p", { className: "pd-review-note" }, t("reviewConsensusMine")),
            h("p", { className: "pd-review-note" }, t("reviewNote")),
            h("p", { className: "pd-review-note", style: { marginTop: "4px", fontWeight: 560 } }, criteriaSourceText),
            !isCustom ? h("p", { className: "pd-review-note" }, t("reviewScaleNote")) : null,
            h("p", { className: "pd-review-note" }, t("reviewLanguageNote")),
            props.mock ? h("p", { className: "pd-review-note", style: { marginTop: "4px" } }, t("reviewMockNote")) : null
          ),
          h("h2", { className: "pd-track-title", style: { marginBottom: "10px" } }, t("reviewRanking")),
          h("p", { className: "pd-hint", style: { marginBottom: "6px" } }, t("tableScrollHint")),
          h(
            "div",
            { className: "pd-table-wrap", tabIndex: 0, role: "region", "aria-label": t("reviewRanking") + " \u2014 " + t("tableScrollHint") },
            h(
              "table",
              { className: "pd-table", style: { minWidth: Math.max(760, 360 + criteria.length * 72) } },
              h("thead", null, h(
                "tr",
                null,
                h("th", { className: "pd-num" }, t("colRank")),
                h("th", null, t("colIdea")),
                h("th", null, t("colSource")),
                h("th", { className: "pd-num" }, t("colTotalDynamic", { max: totalMax })),
                criteria.map((c) => h("th", { className: "pd-num", key: c.id, title: c.description || c.label, style: { whiteSpace: "normal", minWidth: "84px", maxWidth: "150px", overflowWrap: "anywhere", lineHeight: 1.4 } }, c.label)),
                h("th", { className: "pd-num" }, gameDomain ? t("designerShort") : "A"),
                h("th", { className: "pd-num" }, gameDomain ? t("producerShort") : "B"),
                h("th", null, t("colWillingness"))
              )),
              h("tbody", null, aggregates.map((a, i) => h(
                "tr",
                { key: a.candidateId },
                h("td", { className: "pd-num" }, String(i + 1)),
                h("td", { className: "pd-idea-cell" }, h("strong", null, a.title), h("span", null, a.candidateId + " \xB7 " + (a.arm === "direct" ? t("sourceDirect") : t("sourceCreative")) + " " + a.originalId)),
                h("td", null, h(SourceBadge, { arm: a.arm, label: a.arm === "direct" ? t("sourceDirect") : t("sourceCreative") })),
                h("td", { className: "pd-num" }, h("strong", null, a.averageTotal.toFixed(1)), h("div", { className: "pd-section-label", style: { margin: "2px 0 0", letterSpacing: 0, fontWeight: 500 } }, gameDomain ? t("scoreSplit", { d: a.designerTotal, p: a.producerTotal }) : "A " + a.designerTotal + " / B " + a.producerTotal)),
                criteria.map((c) => h("td", { className: "pd-num", key: c.id }, (a.dimensions && typeof a.dimensions[c.id] === "number" ? a.dimensions[c.id] : 0).toFixed(1))),
                h("td", { className: "pd-num" }, a.designerTotal),
                h("td", { className: "pd-num" }, a.producerTotal),
                h("td", null, h(Willingness, { willingness: a.willingness, t, game: gameDomain }))
              )))
            )
          ),
          h("div", { className: "pd-reviewers" }, reviewers.map((r) => {
            const ordered = Array.isArray(r.ranking) ? r.ranking.map((id) => (r.scores || []).find((s) => s.candidateId === id)).filter(Boolean) : [];
            return h(
              "section",
              { className: "pd-reviewer", key: r.reviewer },
              h(
                "div",
                { className: "pd-reviewer-head" },
                h("h3", { className: "pd-reviewer-title" }, reviewerTitle(r)),
                h("p", { className: "pd-hint" }, reviewerDesc(r))
              ),
              h(
                "div",
                { className: "pd-reviewer-picks" },
                h("div", null, h("span", { className: "pd-reviewer-pick-label" }, t(pickTopKey)), r.topPick + " \xB7 " + titleOf(r.topPick)),
                h("div", null, h("span", { className: "pd-reviewer-pick-label" }, t(pickSurprisingKey)), r.mostSurprising + " \xB7 " + titleOf(r.mostSurprising)),
                h("div", null, h("span", { className: "pd-reviewer-pick-label" }, t(pickOverhypedKey)), r.mostOverhyped + " \xB7 " + titleOf(r.mostOverhyped))
              ),
              h("h4", { className: "pd-section-label" }, t("reviewerVerdicts")),
              h("ul", { className: "pd-verdict-list" }, ordered.map((s) => h(
                "li",
                { className: "pd-verdict", key: s.candidateId },
                h(
                  "div",
                  { className: "pd-verdict-head" },
                  h("span", null, s.candidateId + " \xB7 " + titleOf(s.candidateId)),
                  h("span", { className: "pd-verdict-score" }, s.total + "/" + totalMax + " \xB7 " + willingnessLabel(s.willingness, t))
                ),
                h("p", { className: "pd-verdict-text" }, s.verdict)
              )))
            );
          }))
        );
      }
      function CreativeProposalsView(props) {
        const data = props.data;
        const t = props.t;
        const finalists = Array.isArray(data.finalists) ? data.finalists : [];
        const process = data.process || null;
        const defaultAnswer = data.defaultAnswer || null;
        const heading = data.mode === "direct" ? t("directHeading") : t("creativeHeading");
        return h(
          "div",
          { className: "pd-body" },
          props.banner || null,
          h(
            "section",
            { className: "pd-track" },
            h(
              "div",
              { className: "pd-track-head" },
              h("h2", { className: "pd-track-title" }, heading),
              h(SourceBadge, { arm: data.mode === "direct" ? "direct" : "creative", label: data.mode === "direct" ? t("sourceDirect") : t("sourceCreative") }),
              h("span", { className: "pd-badge" }, t("finalistCount", { n: finalists.length }))
            ),
            process ? h(
              "div",
              { className: "pd-process" },
              h("span", { className: "pd-process-item" }, t("processSeeds", { n: process.seeds })),
              h("span", { className: "pd-process-item" }, t("processHybrids", { n: process.hybrids })),
              h("span", { className: "pd-process-item" }, t("processCritiques", { n: process.critiques }))
            ) : null,
            defaultAnswer && defaultAnswer.summary ? h(
              "div",
              { className: "pd-default-answer" },
              h("strong", null, t("defaultAnswerTitle")),
              h("p", null, defaultAnswer.summary)
            ) : null,
            h("div", { className: "pd-ideas" }, finalists.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))
          )
        );
      }
      function ResultView(props) {
        const payload = props.result;
        const data = payload.data || {};
        const t = props.t;
        const isCreativeEngine = data.engine === "creative";
        const review = data.aiReview && data.aiReview.enabled ? data.aiReview : null;
        const tab = props.tab;
        const onTabChange = props.onTabChange;
        const headingRef = useRef(null);
        useEffect(() => {
          if (headingRef.current) {
            try {
              headingRef.current.focus();
            } catch {
            }
          }
        }, [data.runId, review ? "with-review" : "without-review"]);
        const requests = data.counts ? data.counts.totalRequests : 0;
        const canReview = Boolean(data.runId || payload.runId);
        const badgeMode = isCreativeEngine ? data.mode === "direct" ? t("badgeDirect") : t("badgeCreative") : t("badgeDual");
        const proposalsLabel = isCreativeEngine ? t("tabsCreative") : t("tabsProposals");
        const reviewMock = data.aiReview && typeof data.aiReview.realCalls === "boolean" ? !data.aiReview.realCalls : !data.realCalls;
        const reviewErrorText = props.reviewError ? props.reviewError : data.reviewError ? t("reviewFailedInline", { msg: data.reviewError.message || data.reviewError.code }) : null;
        const providerText = data.provider === "dsh" ? "DSH" : data.provider || "\u2014";
        const reviewBanner = !review ? h(
          "div",
          { className: "pd-review-banner" },
          h("div", { className: "pd-review-kicker" }, t("reviewOptionalTitle")),
          h("p", { className: "pd-review-note" }, t("reviewOptionalHint")),
          reviewErrorText ? h(
            "div",
            { className: "pd-error", role: "alert", style: { marginTop: "10px" } },
            h("strong", null, t("reviewFailedTitle")),
            h("p", null, reviewErrorText)
          ) : null,
          props.reviewBusy ? h(
            "div",
            { style: { marginTop: "10px" } },
            h("div", { className: "pd-progressbar", role: "progressbar", "aria-label": t("tabsReview"), "aria-valuetext": t("reviewRunning") }, h("span", null)),
            h("p", { className: "pd-hint", style: { marginBottom: "8px" } }, t("reviewRunning")),
            h(LiveProgress, { t, route: props.liveRoute, events: props.liveEvents }),
            h(
              "div",
              { className: "pd-review-actions" },
              h("button", { type: "button", className: "pd-btn pd-btn-small", onClick: props.onCancelReview }, t("cancelReview"))
            )
          ) : h(
            "div",
            { className: "pd-review-actions" },
            h("button", { type: "button", className: "pd-btn pd-btn-primary", onClick: props.onRunReview, disabled: Boolean(props.busy) || !canReview }, t("runReview")),
            data.reviewError ? h("span", { className: "pd-hint" }, t("reviewFailedRetry")) : null
          )
        ) : null;
        return h(
          "section",
          { className: "pd-result" },
          h(
            "div",
            { className: "pd-result-head" },
            h(
              "div",
              { className: "pd-result-title-row" },
              h("h2", { ref: headingRef, tabIndex: -1, className: "pd-result-title" }, data.name || t("panelTitle")),
              h("span", { className: "pd-badge" }, badgeMode),
              h("span", { className: "pd-badge" + (data.realCalls ? " is-accent" : "") }, data.realCalls ? t("realBadge") : t("mockBadge")),
              review ? h("span", { className: "pd-badge is-accent" }, t("badgeWithReview")) : null
            ),
            h("p", { className: "pd-hint" }, t("resultMeta", { provider: providerText, model: data.model || "\u2014", requests, runId: data.runId || payload.runId || "\u2014" }))
          ),
          data.realCalls ? null : h("div", { className: "pd-mock", role: "note" }, t("mockWarning")),
          review ? h(
            "div",
            { className: "pd-tabs", role: "group", "aria-label": t("tabsAria") },
            h("button", { type: "button", "aria-pressed": tab === "proposals", className: "pd-tab" + (tab === "proposals" ? " is-active" : ""), onClick: () => onTabChange("proposals") }, proposalsLabel),
            h("button", { type: "button", "aria-pressed": tab === "review", className: "pd-tab" + (tab === "review" ? " is-active" : ""), onClick: () => onTabChange("review") }, t("tabsReview"))
          ) : null,
          tab === "review" && review ? h(ReviewView, { review, t, mock: reviewMock }) : isCreativeEngine ? h(CreativeProposalsView, { data, t, banner: reviewBanner }) : h(ProposalsView, { data, t, banner: reviewBanner }),
          h(
            "div",
            { className: "pd-files" },
            data.workspacePath ? h("div", { className: "pd-file-row" }, h("span", { className: "pd-file-label" }, t("fileWorkspace")), h("span", { className: "pd-code" }, data.workspacePath)) : null,
            h("div", { className: "pd-file-row" }, h("span", { className: "pd-file-label" }, t("fileRunDir")), h("span", { className: "pd-code" }, data.runDir || "")),
            h("div", { className: "pd-file-row" }, h("span", { className: "pd-file-label" }, isCreativeEngine ? t("fileSummary") : t("fileProposals")), h("span", { className: "pd-code" }, data.proposalsPath || "")),
            review && data.aiReview.reportPath ? h("div", { className: "pd-file-row" }, h("span", { className: "pd-file-label" }, t("fileReview")), h("span", { className: "pd-code" }, data.aiReview.reportPath)) : null
          ),
          h("p", { className: "pd-next" }, isCreativeEngine ? t("resultNextCreative") : t("resultNext"))
        );
      }
      function GameDesignPanel(props) {
        const ctx = props.ctx || GLOBAL_CONTEXT;
        const t = useT(ctx);
        const useWorkspaces = props.useWorkspaces;
        let workspaces = null;
        if (typeof useWorkspaces === "function") {
          workspaces = useWorkspaces((s) => s);
        }
        const items = workspaces && Array.isArray(workspaces.items) ? workspaces.items.filter((w) => w && typeof w.path === "string") : [];
        const wsPhase = workspaces && workspaces.phase;
        const wsState = workspaces && workspaces.state;
        const wsLoading = Boolean(workspaces) && (wsPhase === "pending" || wsState === "loading");
        const wsFailed = Boolean(workspaces) && wsState === "error";
        const wsReady = Boolean(workspaces) && items.length > 0 && !wsLoading && !wsFailed;
        const [selectedWs, setSelectedWs] = useState("");
        const effectiveWs = selectedWs && items.some((w) => w.path === selectedWs) ? selectedWs : items[0] ? items[0].path : "";
        const currentLocale = localeIdOf(ctx);
        const [topicId, setTopicId] = useState("game");
        const topic = topicById(topicId);
        const isGame = topic.id === "game";
        const [engineId, setEngineId] = useState("creative");
        const engine = isGame ? "game" : engineId;
        const currentExample = exampleFor(topicId, ctx);
        const [brief, setBrief] = useState(() => exampleFor("game", ctx));
        const [isExample, setIsExample] = useState(true);
        const [aiReview, setAiReview] = useState(false);
        const [criteria, setCriteria] = useState("");
        const [phase, setPhase] = useState("idle");
        const [elapsed, setElapsed] = useState(0);
        const [result, setResult] = useState(null);
        const [error, setError] = useState(null);
        const [notice, setNotice] = useState(null);
        const [statusMessage, setStatusMessage] = useState("");
        const [tab, setTab] = useState("proposals");
        const [reviewBusy, setReviewBusy] = useState(false);
        const [reviewError, setReviewError] = useState(null);
        const [liveRoute, setLiveRoute] = useState(null);
        const [liveEvents, setLiveEvents] = useState([]);
        const abortRef = useRef(null);
        const reviewAbortRef = useRef(null);
        const seqRef = useRef(0);
        const reviewSeqRef = useRef(0);
        const startRef = useRef(0);
        useEffect(() => {
          if (phase !== "running") return void 0;
          startRef.current = Date.now();
          setElapsed(0);
          const id = setInterval(() => {
            setElapsed(Math.max(0, Math.floor((Date.now() - startRef.current) / 1e3)));
          }, 1e3);
          return () => clearInterval(id);
        }, [phase]);
        useEffect(() => {
          if (isExample) setBrief(currentExample);
        }, [currentLocale, topicId]);
        useEffect(() => () => {
          if (abortRef.current) abortRef.current.abort();
          if (reviewAbortRef.current) reviewAbortRef.current.abort();
        }, []);
        const running = phase === "running";
        const busy = running || reviewBusy;
        function criteriaLineCount(text) {
          return String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).length;
        }
        function selectTopic(nextId) {
          if (busy || nextId === topicId) return;
          setTopicId(nextId);
          setError(null);
          setReviewError(null);
          setStatusMessage("");
          setResult(null);
          setTab("proposals");
          if (isExample || brief.trim() === "") {
            setBrief(exampleFor(nextId, ctx));
            setIsExample(true);
            setNotice(null);
          } else {
            setNotice("briefKeptNotice");
          }
        }
        function selectEngine(nextId) {
          if (busy || isGame || nextId === engineId) return;
          setEngineId(nextId);
          setError(null);
          setReviewError(null);
          setStatusMessage("");
          setResult(null);
          setTab("proposals");
        }
        function applyLiveEvent(event) {
          if (!event || typeof event !== "object") return;
          if (event.type === "start") {
            setLiveRoute(event);
            return;
          }
          if (event.type === "request-start") {
            setLiveEvents((prev) => [...prev, {
              key: String(event.requestId || "") + ":" + String(event.sequence === void 0 ? prev.length : event.sequence),
              requestId: event.requestId,
              sequence: event.sequence,
              task: event.task,
              provider: event.provider,
              model: event.model,
              state: "running"
            }]);
            return;
          }
          if (event.type === "request-end") {
            setLiveEvents((prev) => {
              const index = prev.findIndex((item) => item.requestId === event.requestId && item.sequence === event.sequence);
              const merged = {
                ...index >= 0 ? prev[index] : {
                  key: String(event.requestId || "") + ":" + String(event.sequence),
                  requestId: event.requestId,
                  sequence: event.sequence,
                  task: event.task,
                  provider: event.provider,
                  model: event.model
                },
                state: event.status === "ok" ? "done" : "failed",
                latencyMs: event.latencyMs,
                usage: event.usage || null,
                error: event.error || null
              };
              if (index < 0) return [...prev, merged];
              return prev.map((item, i) => i === index ? merged : item);
            });
          }
        }
        async function readResponsePayload(response) {
          const contentType = response.headers.get("content-type") || "";
          if (contentType.includes("ndjson")) {
            return await readNdjsonResponse(response, applyLiveEvent);
          }
          let payload = null;
          let raw = "";
          try {
            raw = await response.text();
            payload = raw ? JSON.parse(raw) : null;
          } catch {
            payload = null;
          }
          if (!response.ok || !payload || payload.ok !== true) {
            const message = payload && (payload.summary || payload.data && payload.data.error && payload.data.error.message) || raw || "HTTP " + response.status;
            throw new Error(message);
          }
          return payload;
        }
        async function generate() {
          const text = brief.trim();
          if (!text) {
            setError(t("emptyBrief"));
            return;
          }
          if (aiReview && criteriaLineCount(criteria) > 8) {
            setError(t("reviewCriteriaTooMany"));
            return;
          }
          if (!wsReady || !effectiveWs) {
            setError(wsLoading ? t("workspaceLoading") : wsFailed ? t("workspaceError") : t("workspaceEmpty"));
            return;
          }
          if (abortRef.current) abortRef.current.abort();
          const controller = new AbortController();
          abortRef.current = controller;
          const seq = ++seqRef.current;
          setPhase("running");
          setError(null);
          setNotice(null);
          setReviewError(null);
          setLiveRoute(null);
          setLiveEvents([]);
          setStatusMessage(t("statusStarted"));
          try {
            const routePath = engine === "game" ? ROUTE : "api/plan-divergence/creative";
            const url = new URL(routePath, document.baseURI);
            const reviewCriteria = aiReview && criteria.trim() ? { reviewCriteria: criteria.trim() } : {};
            const body = engine === "game" ? { brief: text, aiReview: Boolean(aiReview), workspacePath: effectiveWs, stream: true, ...reviewCriteria } : { brief: text, mode: engine, aiReview: Boolean(aiReview), workspacePath: effectiveWs, stream: true, ...reviewCriteria };
            const response = await fetch(url.href, {
              method: "POST",
              credentials: "same-origin",
              cache: "no-store",
              signal: controller.signal,
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body)
            });
            const payload = await readResponsePayload(response);
            if (seq !== seqRef.current) return;
            setResult(payload);
            setPhase("done");
            setTab("proposals");
            const hasReview = Boolean(payload.data && payload.data.aiReview && payload.data.aiReview.enabled);
            if (engine === "game") {
              const directCount = payload.data && payload.data.tracks && payload.data.tracks.direct ? payload.data.tracks.direct.finalists.length : 0;
              const creativeCount = payload.data && payload.data.tracks && payload.data.tracks.creative ? payload.data.tracks.creative.finalists.length : 0;
              setStatusMessage(hasReview ? t("statusCompletedReview", { direct: directCount, creative: creativeCount }) : t("statusCompleted", { direct: directCount, creative: creativeCount }));
            } else {
              const n = payload.data && Array.isArray(payload.data.finalists) ? payload.data.finalists.length : 0;
              setStatusMessage(hasReview ? t("statusCompletedCreativeReview", { n }) : t("statusCompletedCreative", { n }));
            }
          } catch (err) {
            if (seq !== seqRef.current) return;
            if (err && err.name === "AbortError") {
              setPhase("idle");
              setNotice("cancelled");
              setStatusMessage(t("cancelled"));
              return;
            }
            setError(friendlyError(err, t));
            setPhase("error");
            setStatusMessage(t("statusFailed"));
          } finally {
            if (abortRef.current === controller) abortRef.current = null;
          }
        }
        function cancelGeneration() {
          if (abortRef.current) abortRef.current.abort();
        }
        function cancelReview() {
          if (reviewAbortRef.current) reviewAbortRef.current.abort();
        }
        async function runReview() {
          const payload = result;
          const data = payload && payload.data ? payload.data : {};
          const runId = data.runId || payload && payload.runId || "";
          const ws = data.workspacePath || (wsReady ? effectiveWs : "");
          if (!runId) {
            setReviewError(t("networkError"));
            return;
          }
          if (!ws) {
            setReviewError(t("workspaceRequiredError"));
            return;
          }
          if (criteriaLineCount(criteria) > 8) {
            setReviewError(t("reviewCriteriaTooMany"));
            return;
          }
          if (reviewAbortRef.current) reviewAbortRef.current.abort();
          const controller = new AbortController();
          reviewAbortRef.current = controller;
          const seq = ++reviewSeqRef.current;
          setReviewBusy(true);
          setReviewError(null);
          setLiveRoute(null);
          setLiveEvents([]);
          setStatusMessage(t("statusReviewStarted"));
          try {
            const reviewPath = data.engine === "creative" ? "api/plan-divergence/creative/review" : "api/plan-divergence/game/review";
            const url = new URL(reviewPath, document.baseURI);
            const response = await fetch(url.href, {
              method: "POST",
              credentials: "same-origin",
              cache: "no-store",
              signal: controller.signal,
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ runId, workspacePath: ws, stream: true, ...criteria.trim() ? { reviewCriteria: criteria.trim() } : {} })
            });
            const out = await readResponsePayload(response);
            if (seq !== reviewSeqRef.current) return;
            const review = out.data && out.data.aiReview;
            if (!review || review.enabled !== true) throw new Error(t("reviewFailedTitle"));
            setResult((prev) => {
              if (!prev) return prev;
              const prevData = prev.data || {};
              return {
                ...prev,
                data: {
                  ...prevData,
                  aiReview: review,
                  counts: {
                    ...prevData.counts || {},
                    ...out.data.counts || {},
                    totalRequests: out.data.counts && typeof out.data.counts.totalRequests === "number" ? out.data.counts.totalRequests : prevData.counts && prevData.counts.totalRequests,
                    reviewers: out.data.counts && typeof out.data.counts.reviewers === "number" ? out.data.counts.reviewers : prevData.counts && prevData.counts.reviewers
                  },
                  artifacts: out.data.artifacts || prevData.artifacts
                }
              };
            });
            setTab("review");
            setStatusMessage(t("statusReviewCompleted", { title: review.topPickTitle || review.topPick }));
          } catch (err) {
            if (seq !== reviewSeqRef.current) return;
            if (err && err.name === "AbortError") {
              setNotice("reviewCancelled");
              setStatusMessage(t("reviewCancelled"));
              return;
            }
            setReviewError(friendlyError(err, t));
            setStatusMessage(t("statusReviewFailed"));
          } finally {
            if (reviewAbortRef.current === controller) reviewAbortRef.current = null;
            setReviewBusy(false);
          }
        }
        function loadExample() {
          if (busy) return;
          setBrief(currentExample);
          setIsExample(true);
          setNotice("exampleLoaded");
          setError(null);
        }
        function onBriefChange(value) {
          setBrief(value);
          setIsExample(false);
          if (notice) setNotice(null);
          if (error) setError(null);
        }
        function onCriteriaChange(value) {
          setCriteria(value);
          if (notice && notice !== "briefKeptNotice") setNotice(null);
          if (error) setError(null);
          if (reviewError) setReviewError(null);
        }
        function toggleAiReview() {
          setAiReview((v) => !v);
          if (error) setError(null);
        }
        const workspaceRow = items.length > 0 && !wsFailed && !wsLoading ? h(
          "div",
          { className: "pd-row" },
          h("label", { className: "pd-label", htmlFor: "pd-workspace" }, t("workspaceLabel")),
          h(
            "select",
            { id: "pd-workspace", className: "pd-select", value: effectiveWs, disabled: busy || !wsReady, onChange: (e) => setSelectedWs(e.target.value) },
            items.map((w) => h("option", { key: w.path, value: w.path }, (w.title || w.path) + " \u2014 " + w.path))
          ),
          h("span", { className: "pd-hint" }, t("workspaceHint"))
        ) : h(
          "div",
          { className: "pd-row" },
          h("span", { className: "pd-label" }, t("workspaceLabel")),
          h(
            "span",
            { className: "pd-hint" + (wsFailed || !wsLoading ? " is-warning" : "") },
            wsLoading ? t("workspaceLoading") : wsFailed ? t("workspaceError") : t("workspaceEmpty")
          )
        );
        const noticeIsKept = notice === "briefKeptNotice";
        const noticeText = notice ? t(notice) : "";
        const counterText = (isExample ? t("examplePrefilled") + " \xB7 " : "") + (noticeText ? noticeText + " \xB7 " : "") + t("briefChars", { n: brief.length });
        const costText = engine === "game" ? aiReview ? t("costWithReview") : t("costNoReview") : engine === "direct" ? aiReview ? t("costDirectReview") : t("costDirect") : aiReview ? t("costCreativeReview") : t("costCreative");
        const generateLabel = running ? t("generatingBtn") : error && !result ? t("retry") : engine === "game" ? t("generate") : t("generateCreative");
        const progressItems = engine === "game" ? [h("span", { key: "direct", className: "pd-progress-item" }, t("progressDirect")), h("span", { key: "creative", className: "pd-progress-item" }, t("progressCreative"))] : engine === "direct" ? [h("span", { key: "direct", className: "pd-progress-item" }, t("progressDirect"))] : [h("span", { key: "creative", className: "pd-progress-item" }, t("progressCreativeFour"))];
        return h(
          "div",
          { className: "pd-root" },
          h("style", null, CSS),
          h("div", { className: "pd-sr", role: "status", "aria-live": "polite", "aria-atomic": "true" }, statusMessage),
          h(
            "header",
            { className: "pd-header" },
            h("div", { className: "pd-eyebrow" }, t("eyebrow")),
            h("h1", { className: "pd-title" }, t("panelTitle")),
            h("p", { className: "pd-subtitle" }, t("panelSubtitle"))
          ),
          h(
            "section",
            { className: "pd-card" },
            h(
              "div",
              { className: "pd-field-head", style: { marginBottom: "4px" } },
              h("span", { className: "pd-label" }, t("modeLabel")),
              h("span", { className: "pd-hint" }, t("modeLabelHint") || "")
            ),
            h(
              "div",
              { className: "pd-modes", role: "group", "aria-label": t("modeLabel") },
              TOPICS.map((m) => h(
                "button",
                {
                  key: m.id,
                  type: "button",
                  "aria-pressed": topicId === m.id,
                  disabled: busy,
                  className: "pd-mode" + (topicId === m.id ? " is-active" : ""),
                  onClick: () => selectTopic(m.id)
                },
                h("span", { className: "pd-mode-name" }, t(m.labelKey) + (topicId === m.id ? " \u2713" : "")),
                h("span", { className: "pd-mode-desc" }, t(m.descKey)),
                h("span", { className: "pd-mode-meta" }, t(m.id === "game" ? "metaGame" : "metaTopic"))
              ))
            ),
            isGame ? h("div", { className: "pd-engine" }, h("p", { className: "pd-hint" }, t("engineGameFixed"))) : h(
              "div",
              { className: "pd-engine" },
              h(
                "div",
                { className: "pd-engine-row" },
                h("span", { className: "pd-label" }, t("engineLabel")),
                h(
                  "div",
                  { className: "pd-engine-group", role: "group", "aria-label": t("engineLabel") },
                  h("button", { type: "button", "aria-pressed": engineId === "creative", disabled: busy, className: "pd-engine-btn" + (engineId === "creative" ? " is-active" : ""), onClick: () => selectEngine("creative") }, t("engineCreative") + (engineId === "creative" ? " \u2713" : "")),
                  h("button", { type: "button", "aria-pressed": engineId === "direct", disabled: busy, className: "pd-engine-btn" + (engineId === "direct" ? " is-active" : ""), onClick: () => selectEngine("direct") }, t("engineDirect") + (engineId === "direct" ? " \u2713" : ""))
                )
              )
            ),
            h(
              "div",
              { className: "pd-field-head", style: { marginTop: "18px" } },
              h("label", { className: "pd-label", htmlFor: "pd-brief" }, t(topic.briefKey)),
              h("button", { type: "button", className: "pd-link", onClick: loadExample, disabled: busy }, t("loadExample"))
            ),
            h("textarea", {
              id: "pd-brief",
              className: "pd-textarea",
              value: brief,
              rows: 10,
              placeholder: t("briefPlaceholder"),
              "aria-describedby": "pd-brief-counter",
              disabled: busy,
              onChange: (e) => onBriefChange(e.target.value)
            }),
            h("div", { id: "pd-brief-counter", className: "pd-counter" + (noticeIsKept ? " is-warning" : "") }, counterText),
            workspaceRow,
            h(
              "div",
              { className: "pd-switch-row" },
              h("button", {
                id: "pd-ai-review",
                type: "button",
                role: "switch",
                "aria-checked": aiReview,
                "aria-labelledby": "pd-ai-review-label",
                "aria-describedby": "pd-ai-review-hint",
                disabled: busy,
                className: "pd-switch" + (aiReview ? " is-on" : ""),
                onClick: toggleAiReview
              }, h("span", { className: "pd-switch-thumb" })),
              h(
                "div",
                { className: "pd-switch-copy" },
                h("label", { id: "pd-ai-review-label", className: "pd-switch-label", htmlFor: "pd-ai-review" }, t("aiReviewLabel")),
                h("span", { className: "pd-switch-state", "aria-hidden": "true" }, aiReview ? t("switchOn") : t("switchOff")),
                h("p", { id: "pd-ai-review-hint", className: "pd-hint" }, t("aiReviewHint"))
              )
            ),
            h(
              "div",
              { className: "pd-criteria" },
              h(
                "div",
                { className: "pd-field-head", style: { marginBottom: "4px" } },
                h("label", { className: "pd-label", htmlFor: "pd-criteria" }, t("reviewCriteriaLabel")),
                criteria ? h("button", { type: "button", className: "pd-link", disabled: busy, onClick: () => onCriteriaChange("") }, t("clearCriteria")) : null
              ),
              h("textarea", {
                id: "pd-criteria",
                className: "pd-textarea",
                rows: 4,
                value: criteria,
                placeholder: t("reviewCriteriaPlaceholder"),
                "aria-describedby": "pd-criteria-hint",
                disabled: busy,
                onChange: (e) => onCriteriaChange(e.target.value)
              }),
              h("p", { id: "pd-criteria-hint", className: "pd-hint", style: { marginTop: "5px" } }, t("reviewCriteriaHint") + " " + t("reviewScaleNote")),
              criteria.trim() && !aiReview ? h("p", { className: "pd-hint", role: "note", style: { marginTop: "5px", fontWeight: 560 } }, t("criteriaNotAppliedHint")) : null
            ),
            h(
              "div",
              { className: "pd-actions" },
              h("button", { type: "button", className: "pd-btn pd-btn-primary", onClick: generate, disabled: busy || brief.trim() === "" || !wsReady || !effectiveWs }, generateLabel),
              h("span", { className: "pd-hint" }, costText)
            ),
            running ? h(
              "div",
              { className: "pd-progress" },
              h("div", { className: "pd-progressbar", role: "progressbar", "aria-label": t("generating"), "aria-valuetext": t("generating") }, h("span", null)),
              h("div", { className: "pd-progress-list" }, progressItems, aiReview ? h("span", { className: "pd-progress-item" }, t("progressReview")) : null),
              h(LiveProgress, { t, route: liveRoute, events: liveEvents }),
              h(
                "div",
                { className: "pd-progress-foot" },
                h("span", null, engine === "game" ? t("progressIndeterminate") : t("progressIndeterminateGeneric")),
                h("span", { "aria-hidden": "true" }, t("elapsed", { s: elapsed }))
              ),
              h(
                "div",
                { className: "pd-review-actions" },
                h("button", { type: "button", className: "pd-btn pd-btn-small", onClick: cancelGeneration }, t("cancel"))
              )
            ) : null,
            error ? h(
              "div",
              { className: "pd-error", role: "alert" },
              h("strong", null, t("errorTitle")),
              h("p", null, error)
            ) : null
          ),
          result ? h(ResultView, { result, t, tab, onTabChange: setTab, onRunReview: runReview, onCancelReview: cancelReview, reviewBusy, reviewError, busy, liveRoute, liveEvents }) : null,
          h("footer", { className: "pd-footer" }, t("footerNote"))
        );
      }
      let GLOBAL_CONTEXT = null;
      function bindPanel(ctx) {
        return function BoundGameDesignPanel(props) {
          GLOBAL_CONTEXT = ctx;
          return h(GameDesignPanel, Object.assign({}, props, { ctx }));
        };
      }
      return {
        inject: ["slots", "locale"],
        apply(ctx) {
          GLOBAL_CONTEXT = ctx;
          if (ctx.effect && ctx.locale && typeof ctx.locale.register === "function") {
            ctx.effect(() => ctx.locale.register(NS, DICT));
          } else if (ctx.locale && typeof ctx.locale.register === "function") {
            ctx.locale.register(NS, DICT);
          }
          const getNavLabel = () => {
            try {
              const bound = ctx.locale && typeof ctx.locale.bind === "function" ? ctx.locale.bind(NS) : null;
              if (bound) {
                const resolved = bound("navLabel");
                if (typeof resolved === "string") return resolved;
              }
            } catch {
            }
            return "PlanDivergence";
          };
          const Panel = bindPanel(ctx);
          ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
            name: "sidebar.panellist",
            id: "plan-divergence",
            order: 65,
            label: getNavLabel
          }, PanelIcon));
          ctx.slots.inject("main", () => ctx.slots.register({
            name: "main",
            key: "plan-divergence"
          }, Panel));
        }
      };
    }
  });
})();
