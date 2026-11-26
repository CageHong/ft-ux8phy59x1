# 任務卡：查其餘 11 個地點的景點細節（第 1 批剩餘＋第 2～5 批）
分支：從目前的 `gemini/research-prague` 開新分支 `gemini/research-all`｜只新增 `docs/research/` 底下的檔案，不改程式碼，也不要打開或修改 `data/places.json`
格式照布拉格那一份（`docs/research/batch1-prague.md`），以下是要改進的地方。

## 和布拉格那一份不同的要求
1. **「來源」欄要寫具體網址**（例：`https://www.hrad.cz/en/prague-castle-for-visitors/tickets`），不能只寫網域。每列至少一個能直接打開核對的網址。
2. **開放時間以官方旅遊局或景點官網的原文為準**。布拉格那份的舊城聖尼古拉教堂時間寫錯了（官方是每天 10:00–17:00）。兩個官方來源互相矛盾時，兩個都寫出來，並在備註標「來源衝突」。
3. **座標**：要寫取自哪裡（維基百科、Mapy.com、官網地址）。泰恩教堂、舊城聖尼古拉教堂的座標偏了 100～200 公尺，所以不確定時寫「查無」，不要用附近的點代替。
4. **有優惠或省錢方法就寫在備註**，例如早鳥價、聯票、交通卡免費（布拉格那份的早鳥半價很有用）。
5. **中文語音導覽**：家人英文不好，請特別留意有沒有中文語音導覽，第三方也可以，要寫來源。

## 分檔與 commit
- 每個地點一個檔案：`docs/research/<地點英文 id>.md`（id：cesky-krumlov、muenchen、wien、wachau、budapest、dunajkanyar、salzburg、salzkammergut、koenigssee、stuttgart、schwarzwald）
- **每完成一個地點就 commit 一次**，訊息：`research: <id> attraction details`；做不完也沒關係，已完成的不會丟
- 每個檔案開頭先回答該地點的「請優先確認」（如果有），再放表格；檔尾寫查詢日期與方法

## 欄位與疲累標準
欄位、疲累程度標準、「2026 年資料要標年份、不推估 2027 年」、「查不到寫查無」，全部照 `research-batch1-prague.md`。

## 景點（★ 是重點；括號是子項目，子項目各自一列；「主題項目」本身只填介紹與來源，不填座標）

### 庫倫洛夫 cesky-krumlov
- ★ 庫倫洛夫城堡與塔（子：斗篷橋 Plášťový most）
- ★ 老城散步（歷史中心）
- 城堡花園
- 埃貢‧席勒藝術中心 Egon Schiele Art Centrum

### 慕尼黑 muenchen
- 瑪麗恩廣場與新市政廳 Marienplatz / Neues Rathaus
- 聖母教堂 Frauenkirche
- 維克圖阿連市場 Viktualienmarkt

### 維也納 wien
- ★ 聖斯德望主教座堂 Stephansdom
- ★ 霍夫堡 Hofburg（子：西西博物館、皇帝寓所、銀器館）
- ★ 美泉宮 Schloss Schönbrunn（子：宮殿、花園、凱旋門 Gloriette）
- ★ 美景宮 Belvedere（子：上宮、下宮、花園）
- 聖彼得教堂 Peterskirche
- 奧地利國家圖書館（國家大廳 Prunksaal）
- 皇家墓穴 Kaisergruft
- 阿爾貝蒂納博物館 Albertina
- 國家歌劇院 Wiener Staatsoper
- 藝術史博物館 Kunsthistorisches Museum
- 自然史博物館 Naturhistorisches Museum
- MQ 博物館區／利奧波德博物館
- 百水公寓 Hundertwasserhaus
- 多瑙河遊船
- 另查（不列表格，寫在檔案開頭）：7 月有哪些適合觀光客的古典音樂會、大概票價

### 瓦豪河谷 wachau
- ★ 梅爾克修道院 Stift Melk
- ★ 瓦豪多瑙河遊船（梅爾克—克雷姆斯段）
- 杜倫斯坦小鎮 Dürnstein（不上城堡遺跡）
- 酒莊與傳統酒館（Heuriger）

### 布達佩斯 budapest
- ★ 布達城堡 Budavári Palota（子：城堡山纜車 Sikló）
- ★ 匈牙利國家美術館
- ★ 匈牙利國會大廈（子：多瑙河岸的鞋子）
- ★ 多瑙河夜遊船
- 布達佩斯歷史博物館
- 漁人堡（子：馬加什教堂）
- 塞切尼鏈橋
- 聖伊什特萬聖殿
- 匈牙利國家歌劇院
- 英雄廣場（子：布達佩斯美術博物館、布達佩斯藝術廳、沃伊達奇城堡）
- 新紐約咖啡館 New York Café
- 恐怖之屋 Terror Háza
- 泡溫泉（主題項目；子：塞切尼溫泉、魯達斯浴場、蓋勒特浴場）

### 多瑙河灣 dunajkanyar
- ★ 聖安德烈小鎮 Szentendre
- ★ 多瑙河灣遊船
- 維謝格拉德城堡 Visegrád
- 埃斯泰爾戈姆大教堂 Esztergom

### 薩爾斯堡 salzburg
- ★ 霍亨薩爾斯堡要塞（含登山纜車）
- ★ 米拉貝爾宮與花園
- ★ 薩爾斯堡主教座堂（子：主教座堂廣場與莫札特廣場、聖彼得修道院與墓園）
- 莫札特出生地（子：糧食胡同 Getreidegasse）
- 海爾布倫宮與機關噴泉
- 薩爾察赫河遊船

### 薩爾茲卡默古特湖區 salzkammergut
- ★ 哈修塔特老鎮（子：哈修塔特湖遊船）
- ★ 哈修塔特鹽礦與景觀台 Skywalk
- ★ 戈紹湖 Gosausee
- 沙夫山齒軌火車 SchafbergBahn
- 聖沃夫岡小鎮與遊船

### 國王湖 koenigssee
- ★ 國王湖遊船與聖巴多羅買教堂（子：上湖 Obersee）
- 鷹巢 Kehlsteinhaus
- 貝希特斯加登鹽礦
- 拉姆紹教堂（子：辛特湖 Hintersee）

### 斯徒加特 stuttgart
- ★ 賓士博物館
- ★ 保時捷博物館
- ★ Motorworld 斯圖加特（Böblingen）
- ★ 斯圖加特美術館 Staatsgalerie
- ★ 汽車工廠參觀（主題項目；子：賓士 Sindelfingen 工廠、保時捷 Zuffenhausen 工廠）
- 王宮廣場與新王宮（子：國王大街、宮殿花園、市集大廳）
- 舊王宮（符騰堡邦立博物館）
- 斯圖加特市立圖書館
- 霍亨索倫城堡

### 黑森林 schwarzwald
- ★ 特里堡瀑布與咕咕鐘
- ★ 蒂蒂湖 Titisee
- 黑森林鐵道 Schwarzwaldbahn
- 黑森林露天博物館 Vogtsbauernhof
- 弗萊堡老城

## 請優先確認（寫在各地點檔案開頭）
- 布達佩斯：蓋勒特浴場是否整修中、2027 年 7 月能否入場；國會大廈導覽是否常售罄、要提前多久買、有無中文
- 維也納：西西博物館是否要預約時段；國家歌劇院 7 月休演期間是否仍有導覽
- 斯徒加特：賓士、保時捷工廠導覽的語言、預約方式、年齡限制；霍亨索倫城堡從停車場或車站上去的接駁
- 黑森林：特里堡瀑布步道的坡度與長度，有沒有不爬坡就能看到瀑布的走法
- 國王湖：鷹巢開放季節與專車；遊船到聖巴多羅買、上湖的班次與排隊狀況
- 湖區：沙夫山齒軌火車是否要預約；哈修塔特鹽礦的步行量（有幾段階梯、溜滑梯可否不坐）
- 慕尼黑：新市政廳木偶報時的時間
