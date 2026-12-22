---
layout: layouts/base.njk
title: 关于稼轩
permalink: /about/
---

<div class="about-hero">
  <div class="about-av"><img src="/assets/images/avatar.jpg" alt="稼轩" /></div>
  <div>
    <h1 class="about-name">我是稼轩</h1>
    <div class="about-line">上海杨浦长大，做企业软件的产品经理。</div>
  </div>
</div>

<div class="about-bio">

要介绍自己，第一反应还是说自己是干什么工作的。想了下又觉得挺没意思的，毕竟我当初重新开始写日记，就是担心每天工作完了以后，能留给我自己的内容太少了。

我是在上海杨浦区长大的，小时候管我们这样的孩子叫“工人子弟”。这个称呼我到现在还有点引以为傲。前段时间和小刘聊我买衣服的习惯，聊来聊去，发现连我为什么喜欢穿牛仔裤，都能往这上面扯。至于为什么要买那么贵的牛仔裤，那是另外一个问题了。

工作上我做的东西和企业怎么管钱有关。平时有人问我为什么不买股票，我一般也就调侃两句。真让我坐下来写，查了不少资料，花了一天时间。以后再有人问我，直接把那篇日记发给他就行了。

倒是有一天回上海，在店里洗了上百个杯子，洗得还挺开心的。几个阿姨叔叔一个下午都在那儿摆造型、拍照，我挺想过去和他们聊会儿天的。可惜了，杯子没洗完。

电影看完了有话想说也会写。至于写的是电影还是我自己，这个有时候我也分不大清楚。

过几年再翻到这些日记，估计有不少地方我自己都想反驳。那也挺好，起码知道当时是怎么想的。

</div>

<div class="section-label">刚才提到的几篇日记</div>
<nav class="diary-picks" aria-label="日记选读">
{% for date in ["2026-04-14", "2026-11-06", "2026-11-14", "2026-10-28", "2026-10-19"] %}
{% for post in collections.posts %}
{% if (post.date | htmlDateString) == date %}
<a href="{{ post.url }}"><time>{{ date }}</time>{{ post.data.title }}</a>
{% endif %}
{% endfor %}
{% endfor %}
</nav>

[给我留言](/guestbook/)　·　[RSS 订阅](/feed.xml)　·　[GitHub](https://github.com/howie79794-sys)
