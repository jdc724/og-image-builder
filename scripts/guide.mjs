// The guide page. Run "npm run build" after editing, and "npm run links" to check the sources.
export const SOURCES = [
  ['The Open Graph protocol', 'ogp.me', 'https://ogp.me/'],
  ['Images in link shares', 'Meta', 'https://developers.facebook.com/docs/sharing/webmasters/images'],
  [
    'Make your website shareable on LinkedIn',
    'LinkedIn',
    'https://www.linkedin.com/help/linkedin/answer/46687',
  ],
  ['Cards markup', 'X', 'https://developer.x.com/cards/markup'],
  [
    'Link previews',
    'WhatsApp',
    'https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/',
  ],
  [
    'Understanding contrast (minimum)',
    'W3C',
    'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html',
  ],
  ['Alt decision tree', 'W3C', 'https://www.w3.org/WAI/tutorials/images/decision-tree/'],
];

export const GUIDE = `
<nav aria-labelledby="toc"><h2 id="toc">On this page</h2><ul class="ticks">
<li><a href="#size">Size and file type</a></li>
<li><a href="#design">What to put in the image</a></li>
<li><a href="#alt">Alt text</a></li>
<li><a href="#add">Add the image to your website</a></li>
<li><a href="#test">Test it, and fix an old preview</a></li>
<li><a href="#many">Many pages at once</a></li>
</ul></nav>

<h2 id="size">Size and file type</h2>
<p>Use 1200 by 630 pixels. It suits all of the apps below, and it’s the size this tool makes.</p>
<div class="scroll" role="region" aria-labelledby="limits" tabindex="0"><table>
<caption id="limits">What each app publishes about preview images. Apps change these without notice.</caption>
<thead><tr><th scope="col">App</th><th scope="col">Shape</th><th scope="col">Smallest</th><th scope="col">Largest file</th></tr></thead>
<tbody>
<tr><th scope="row">Facebook</th><td>1.91 to 1</td><td>200 × 200, or 600 × 315 for a large image</td><td>8 MB</td></tr>
<tr><th scope="row">LinkedIn</th><td>1.91 to 1</td><td>1200 × 627</td><td>5 MB</td></tr>
<tr><th scope="row">X</th><td>2 to 1, so a little is trimmed from the top and bottom</td><td>300 × 157</td><td>5 MB</td></tr>
<tr><th scope="row">WhatsApp</th><td>4 to 1 or less</td><td>300 wide</td><td>600 KB</td></tr>
</tbody></table></div>
<p>Use PNG for flat color and words, and JPEG for photos. “Best for this image” picks for you. Don’t use SVG, which X doesn’t support.</p>

<h2 id="design">What to put in the image</h2>
<ul class="ticks">
<li><strong>One idea.</strong> A short title is larger, and people see these images at about a third of their full size.</li>
<li><strong>Your name or logo.</strong> Most apps show your web address below the image, so you can leave that out.</li>
<li><strong>Strong contrast.</strong> Keep words at 4.5 to 1 or more. The editor measures this, including over photos.</li>
<li><strong>Nothing important at the edges.</strong> Some apps trim the image or cut a square from the middle.</li>
<li><strong>Different words from the page title, if you can.</strong> The title usually appears right beside the image.</li>
</ul>

<h2 id="alt">Alt text</h2>
<p>Alt text tells people who can’t see the image what it says and shows. The editor starts it with the words in the image. If you add a photo, say what the photo shows.</p>
<ul class="ticks">
<li>Lead with the title or main message.</li>
<li>Leave out “image of”. Screen readers already say it’s an image.</li>
<li>Stay under 420 characters, the most that X allows.</li>
</ul>

<h2 id="add">Add the image to your website</h2>
<ol class="ticks">
<li>Download the image and upload it to your website.</li>
<li>Copy its full address, starting with https://, into <strong>Image address</strong> in the editor.</li>
<li>Copy the meta tags and paste them inside the page’s <code>&lt;head&gt;</code>.</li>
<li>Publish the page.</li>
</ol>
<h3>If you use a website builder</h3>
<p>You may not need the meta tags. Many website builders and SEO plugins have a field called social image, sharing image or Open Graph image. Upload the image there, and add the alt text if there is a field for it. Use one method or the other, because two sets of tags can conflict.</p>
<h3>If your pages are built with JavaScript</h3>
<p>Put the tags in the HTML that the server sends. Apps that make previews often don’t run scripts.</p>

<h2 id="test">Test it, and fix an old preview</h2>
<p>Apps keep a copy of the image, so a change might not show up right away.</p>
<ul class="ticks">
<li>Facebook: <a href="https://developers.facebook.com/tools/debug/">Sharing Debugger</a> (needs a Facebook account)</li>
<li>LinkedIn: <a href="https://www.linkedin.com/post-inspector/">Post Inspector</a> (needs a LinkedIn account)</li>
<li>Other apps: paste the link into a message to yourself.</li>
</ul>
<p>If an old image keeps showing, give the new one a different file name and update the tag. Facebook, for example, saves images by their address.</p>

<h2 id="many">Many pages at once</h2>
<p>Open <a href="../#many">Many pages</a> and paste a spreadsheet with a row for each page. You get a zip with an image for each row, and a spreadsheet of meta tags. These are the columns:</p>
<div class="scroll" role="region" aria-labelledby="columns" tabindex="0"><table>
<caption id="columns">Only title is required. Columns can be in any order.</caption>
<thead><tr><th scope="col">Column</th><th scope="col">What it holds</th></tr></thead>
<tbody>
<tr><th scope="row">title</th><td>The main words, or the quote</td></tr>
<tr><th scope="row">mark</th><td>Words from the title to highlight</td></tr>
<tr><th scope="row">label</th><td>The small line above the title</td></tr>
<tr><th scope="row">text</th><td>The supporting line, or an event’s time and place</td></tr>
<tr><th scope="row">points</th><td>Items for the Checklist layout, with a semicolon between them</td></tr>
<tr><th scope="row">figure</th><td>The number, for the Big number layout</td></tr>
<tr><th scope="row">name, role</th><td>The author or speaker</td></tr>
<tr><th scope="row">date</th><td>An event date, like 2027-03-18 or 3/18/2027</td></tr>
<tr><th scope="row">url</th><td>The page’s full address</td></tr>
<tr><th scope="row">file</th><td>A file name. If it’s empty, the title is used.</td></tr>
<tr><th scope="row">alt</th><td>Alt text. If it’s empty, the words in the image are used.</td></tr>
</tbody></table></div>
`;
