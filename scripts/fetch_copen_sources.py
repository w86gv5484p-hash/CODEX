"""COPEN CARE の素材集め（一時的なスクリプト。PR の前に削除する）。
Wikimedia Commons でコペン（LA400）の自由ライセンス画像を探して縮小版を保存し、
partsouq のカタログページを取得できるか試す。結果は copen/_fetch/ に置く。"""
import json, os, re, time, urllib.error, urllib.parse, urllib.request

OUT = "copen/_fetch"
UA = "COPEN-CARE-asset-collector/1.0 (personal non-commercial app; GitHub Actions)"
FREE = re.compile(r"^(CC0( 1\.0)?|CC BY(-SA)? [0-9.]+( [a-z]+)?|Public domain|PD.*)$", re.I)


def get(url, binary=False, headers=None):
    # Wikimedia は短時間の連続アクセスで 429 を返すため、間隔を空け、429 のときは待ってやり直す
    for attempt in range(6):
        time.sleep(2)
        req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
                return data if binary else data.decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 5:
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 15 * (attempt + 1)
            print("429, waiting", wait)
            time.sleep(min(wait, 120))


def api(params):
    params = {**params, "format": "json", "formatversion": "2"}
    return json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)))


def commons():
    os.makedirs(f"{OUT}/commons", exist_ok=True)
    titles = []
    for q in ["Copen GR SPORT", "Daihatsu Copen LA400"]:
        try:
            res = api({"action": "query", "list": "search", "srsearch": q, "srnamespace": 6, "srlimit": 100})
            titles += [x["title"] for x in res["query"]["search"]]
        except Exception as e:
            print("search failed", q, e)
    for cat in ["Category:Daihatsu Copen GR Sport", "Category:Toyota Copen GR Sport", "Category:Daihatsu Copen (LA400)",
                "Category:Daihatsu Copen"]:
        try:
            res = api({"action": "query", "list": "categorymembers", "cmtitle": cat, "cmlimit": 500, "cmtype": "file|subcat"})
            mem = res.get("query", {}).get("categorymembers", [])
            print(cat, len(mem))
            titles += [m["title"] for m in mem if m["title"].startswith("File:")]
            for sub in [m["title"] for m in mem if m["title"].startswith("Category:")]:
                r2 = api({"action": "query", "list": "categorymembers", "cmtitle": sub, "cmlimit": 500, "cmtype": "file"})
                files = r2.get("query", {}).get("categorymembers", [])
                print("  ", sub, len(files))
                titles += [m["title"] for m in files]
        except Exception as e:
            print("cat failed", cat, e)
    titles = list(dict.fromkeys(t for t in titles if re.search(r"\.(jpe?g|png|webp)$", t, re.I)))
    print("candidate files", len(titles))
    info = []
    for i in range(0, len(titles), 40):
        res = api({"action": "query", "titles": "|".join(titles[i:i + 40]), "prop": "imageinfo|categories", "cllimit": 50,
                   "iiprop": "url|size|extmetadata", "iiurlwidth": 1280,
                   "iiextmetadatafilter": "LicenseShortName|Artist|ImageDescription|DateTimeOriginal"})
        for p in res["query"]["pages"]:
            ii = (p.get("imageinfo") or [{}])[0]
            md = ii.get("extmetadata", {})
            val = lambda k: re.sub(r"<[^>]+>", "", md.get(k, {}).get("value", "")).strip()
            info.append({"title": p["title"], "license": val("LicenseShortName"), "artist": val("Artist"),
                         "description": val("ImageDescription")[:400], "date": val("DateTimeOriginal"),
                         "width": ii.get("width"), "height": ii.get("height"), "thumb": ii.get("thumburl"),
                         "page": ii.get("descriptionurl"), "categories": [c["title"] for c in p.get("categories", [])]})
    # 2代目（LA400）らしく、自由ライセンスのものだけ縮小版を保存する
    n = 0
    for x in info:
        text = (x["title"] + " " + x["description"] + " " + " ".join(x["categories"])).lower()
        if not FREE.match(x["license"] or "") or "copen" not in text or not x["thumb"]:
            continue
        if re.search(r"l880|first generation", text) and not re.search(r"la400|gr sport|robe|cero|xplay", text):
            continue
        name = re.sub(r"[^A-Za-z0-9._-]+", "_", x["title"][5:])[:100]
        try:
            open(f"{OUT}/commons/{name}", "wb").write(get(x["thumb"], binary=True))
            x["saved"] = name
            n += 1
        except Exception as e:
            print("download failed", x["title"], e)
    json.dump(info, open(f"{OUT}/commons/index.json", "w"), ensure_ascii=False, indent=1)
    print("saved", n)


def partsouq():
    os.makedirs(f"{OUT}/partsouq", exist_ok=True)
    url = "https://partsouq.com/catalogs/toyota/vehicle/copen-cm04h/at/2019-10/"
    hdr = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
           "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9"}
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=60) as r:
            open(f"{OUT}/partsouq/root.html", "wb").write(r.read())
            print("partsouq", r.status)
    except urllib.error.HTTPError as e:
        open(f"{OUT}/partsouq/root.html", "wb").write(e.read())
        print("partsouq HTTP", e.code)
    except Exception as e:
        print("partsouq failed", e)


def epc():
    # パーツリストの出典候補（electronicpartscatalogue.com のトヨタ コペン GR SPORT・カタログ 595110）の HTML を保存して構造を確かめる
    os.makedirs(f"{OUT}/epc", exist_ok=True)
    hdr = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
           "Accept": "text/html", "Accept-Language": "en-US,en;q=0.9"}
    for name, url in [("root-pt", "https://electronicpartscatalogue.com/pt/toyota/catalog/JP/595110"),
                      ("root-en", "https://electronicpartscatalogue.com/en/toyota/catalog/JP/595110"),
                      ("robots", "https://electronicpartscatalogue.com/robots.txt")]:
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=60) as r:
                open(f"{OUT}/epc/{name}.html", "wb").write(r.read())
                print(name, r.status)
        except urllib.error.HTTPError as e:
            open(f"{OUT}/epc/{name}.html", "wb").write(e.read())
            print(name, "HTTP", e.code)
        except Exception as e:
            print(name, "failed", e)
        time.sleep(3)


if __name__ == "__main__":
    for f in (epc,):  # 写真は取得済み。partsouq は Cloudflare の確認画面（403）で取得できなかったため外す
        try:
            f()
        except Exception as e:
            print(f.__name__, "failed", e)
