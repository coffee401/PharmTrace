"""Regression checks for known reports versus external discovery links."""
import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from update import unique_links, report_url_key

class KnownReport(unittest.TestCase):
    def test_tracking_does_not_duplicate_or_rewrite(self):
        base="https://example.org/news?article=100"
        varied=base+"&utm_campaign=social&fbclid=123#title"
        out=unique_links([dict(name="新闻",url=base),dict(name="新闻",url=varied)],True)
        self.assertEqual(len(out),1)
        self.assertEqual(out[0]["url"],base)

    def test_wechat_identity_query_preserved(self):
        base="https://mp.weixin.qq.com/s?__biz=ABCD&mid=123&idx=1&sn="
        self.assertNotEqual(report_url_key(base+"x"),report_url_key(base+"y"))
        self.assertEqual(report_url_key(base+"x"),report_url_key(base+"x&utm_source=foo"))

    def test_explicit_reprint_group_does_not_discard_original(self):
        src=[dict(name="原报道",kind="原发",url="https://example.org/original",originKey="original-1"),
             dict(name="转载",kind="转载",url="https://example.net/copy",originKey="original-1",
                  proof="https://example.net/disclosure")]
        self.assertEqual(len(unique_links(src,True)),2)
        self.assertEqual({r["originKey"] for r in unique_links(src,True)},{"original-1"})
        src[1]["proof"]="javascript:alert('x')"
        self.assertNotIn("proof",unique_links(src,True)[1])

    def test_unique_url_conflicting_relationship_is_unknown(self):
        u="https://example.org/article"
        src=[dict(name="C",url=u,kind="原发",originKey="first"),dict(name="C",url=u,kind="转载",originKey="other")]
        r=unique_links(src,True)[0]
        self.assertNotIn("originKey",r)
        self.assertEqual(r["kind"],"未判定")

if __name__=="__main__":
    unittest.main()
