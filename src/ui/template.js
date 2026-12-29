// Shadow DOM overlay markup.

export function renderOverlayHtml(styleCss, version = '') {
  const verTag = version ? ` v${version}` : '';
  return `<style>${styleCss}</style>
  <div class="adv-layer" id="adv-layer"></div>
  <div class="wm" id="wm" title="CrabHook Adventure${verTag}"></div>
  <button class="mob-btn" id="mob-btn" aria-label="打开冒险助手"><img alt="" draggable="false" src="data:image/webp;base64,UklGRi4JAABXRUJQVlA4WAoAAAAQAAAAZwAAVgAAQUxQSAYEAAABoAVJtmnb6o1jXNu2bdu2bdu2bdu2bR/r6ujah6s/1tqaa37dh4iICcD/iE3SNYvkMi+urrGZt11UeZeUktQGfqkAoFo8ORBAFn/eNkkmWxZV8nDyXQE43ycZmQEp7pFxRVUp88siR/SHbgBak6RPsfFUbytwmiRnAqgZ8KemJFqRXOuNIyrGUzuWah+jcVwMOVMSE0jy3vo/GrYq+0+S5D7dlSys2q5y8AMjgOyVTLopHhOzpwJwR4BIL+Rf8ZltddOAZPzRVTECKPs2/yA5VjfVKPog3VQQrpcekrgAKKSI1hqAKblYVV77bOlRcJhwa/K2XfkwvLtQw0kyjuLHkORWoaoo1HE/oVJF6yihpFC4oqPX3mKt0dE1iJpx0ar5U6dG6uj3wslzV6wsJsAMyvGYAM0lMUkA1xdS+JxJAAyUwjqImOyNBH4XFiJtiAR+FndYqT4rLrymDKOvrx9a3eSA8nGUajcHlEmQS2cHYIFUTjg5wvOhRCKzwaHFP0kjth0cm8RXGpFJHON9nvI8n8sRbkcp0/DW9nPeTbkqyzztZNpA6d4pap+llPDnXvaYRTkvNthiGEPNr3/k8NWKUBdbXEI1fpZbKYO42XvIRQs0NsNWw2aNHxlS+JJnjuvrQiX3Nwz1Hqb6mscmpPdVcQzKfmdI8ronEvRz2ISOVJrhiGoE7FjgjSokCbqTI4HhuglMD+M1bkayCJKXne2BkuEkORJYzLcpYNyjUkT6pRFZAiifGJwKTUh+yQ/7lo0kGZkBLqc4BUj+kGTMmgVX40X4sWf0EB/Vu3IA9il1gd0k+8Pe5SJJrgXS+HzPAeQMIfm6cZUYEfxazgsjyUcFABRRlgLpP5FHjXZD2QgytjJQ9Nt+AEVfk+QP2nygaZN14XfPnLr6PCLegsWNyQHggK8XMIh8lwkOLBNOPnQHmiWUBVDwJS0nJvx49/zSvpVTh3SrAGRJDgDmFIXbLYq2wqcF1Hm/lAOcHzOxORxa6h05HcDkAwCQ9oClkDrpk5hhz7KfLbwZmxSac6YDqKdwFRxc/DVjagPmzbkBwND+oaLBu2Vg18pR1EwYlxranus8AdNlPkviKBQOZlAqIHMRFeBc7q4G/yzKYIcuX6mpDIblzCUAVFd+loHj8/lzNazOEaZBhs/KZ0OBPdROGAorDQCwlyMgYi6fhBJWoUy0FvnzwuiqmTQMaRvt/EHt751ga7pfp81CIMeb49ahcpQF9VjA2P/sgw+0/LQcbO7wKwcELfm+sHUo4WPFNS8A6XfT8udZSWH71ikQtm5HG5B2e6LW1XTQrHEwiuSvJ1NzwI6mCZ7iwMUWoMaBiLg/vuM9YDl1mbpVczrBrgYn6Dtlgdxu+AsUVlA4IAIFAADwGQCdASpoAFcAPm0ylEckIyIhKHi7mIANiWwIcAvwCBAfgB+gH9ARasn/47riMrdV/JflxuUu/XIxG26hscPqA8wD+AfzPpAeYD+a/3r9lvd7/m/7R+6j0AP49/k//p2AH7XewB+5Pqrf7z9pvgV/b/9yPgL/Y//y9YB//36Aeul04yWYneTi+XZETHeipp4sxPl6ryiLc4pBjdqhX+zdcHreGTcIq2vbmroy9e/jY/wm8K+kZzZKJLBQkOmuBuS+PFAECtIBkm8UmNgTlCCkDCNs37bDXoAA/uQlgAEP/qolINOhOoE5Npkg3exLU3j2eYqft1U8lq9zr+lh5kCZUXAje/v2BulbIaIiL/dsntwbg+LRNONQyhkIBQAKidLGoOCsxRcFqhRtXKtZaLY9QZmSiXjebWzKYBxQMTLzMVTM8AtTp9m9znN2RFQ0cfAxnrthgAdWYv6+rLZUHrPDMM51HIYyNncIuKJQtqA++FJgv7+gJ+EnuQdjnUhOelRbfpudK/oQN4lNT45cuWWu46b+9S3sASRg/tRtzeCOAJxpZQ40///VnUfSJOLWrywr271vOjrGcbSyY243sNI/i96xw9xC/sAx73U0FfC1Ym9x3Z9ZtjhzIlOM67KD40nx2/0IlWiCd8HToTTCubQq+nJJADuxal8CIEsjsnk3Ht6LGLleUCr62txeYO+m+Vvg37jl329AC4PSO+P0GyCC38P014f8YX5dpu3gkcpHiDo2enKHT9kLvauXDAnkPBBAKW1I8MkjN7Kp62lbM9ot0pbm69ZQNkLVmwqGWnXrr4uYnn1ODdGUv6jsQsv6pj2REyo/LfnzZ5ZwzJcp/FCaPbz/Rk1/1UjafZEI15gPASyhTu1nQXdO9i+sojyRYaY8ZHGuh970dA/7I57m4DQ2jj+VGHGj0zYtcsWU6XksSoTRTm/MYBIpX3Q60mRZzOWxajvnVA3nAA/jq90y6bX4N/bnXg9/6Rl1tn9x6x38oT83H+aYJgYsw+oSDBRE4CN9UQJ//8eygHkFJy1P7iwOJho3GPQ9u/Y2Vmdv/8s///p02BgaxOkWvxaS8SKK8yhO36fILX3JH81N9pUpwKWH4X1GaUlOJJVmG1NC3+us5OG8Vdup3mcsiauF/FDM4V8I+AteXYlpHZP3d0bh4i/nvbXUG1MPk8+nFj5JMvh4u7JVy0xcBJEZ84FT7Hb/GJiOqy2d+GGbWKWteScRJLVh+0FGqFqbOlPziJMq3Z+fvbG3h8961YGu2Ss2ReMBwGfWc3WXJ8epHthYzHzIWYzSfIjRkBcz43rZzSDcVxkitT0B3XIwMUJExY7W60w1thia7T40v9zENh5A+Ubk/A4WkhBgK+dupXQdYjc9UQcLdrUpX81RRXA73KVO+kouZuBYfftVYsKoj1HuGEmqE2dIRXh70Q2TnuAZrwfoKUCYffZlfdrTGL167fy4wQTI5qQB7jDME01T4UOWScSyCPdrdRG2n+yzBchDTfnOJBnMTd+C+mvGjrB1b03HyCG+lrM4ISbg6/usvN4uEkxaFyT6Hpmhon8hz8XroRhzJr71dp43/sRxdnyvbMCOMNPfd4z62xww8HtGP6C8qjCAwz9e1oh/wTdQ8BL7YtukZxphCFPA4XQuqcU8QSlm6+UTL5joYStAP/7SFB4SHAc/mitzkfBzoYj5Gv+ysPchomAAAAAA"></button>
  <aside role="tooltip" id="help" hidden></aside><div class="win" id="win">
    <div class="tb" id="tb">
      <button class="ib" id="col" title="折叠"><span class="tri"></span></button>
      <span class="tt" id="tt">钓蟹大冒险 · 冒险助手${verTag}</span>
      <button class="ib" id="cls" title="收起">×</button>
    </div>
    <div class="content">
      <div class="coop-bar" id="coop-bar">联机模式下仅开放辅助功能</div>
      <div class="tabs" id="tabs">
        <button class="tab active" data-t="combat">战斗</button>
        <button class="tab" data-t="effect">效果</button><button class="tab" data-t="deck">添加</button><button class="tab" data-t="library">牌组</button>
        <button class="tab" data-t="run">冒险</button>
        <button class="tab" data-t="agi">建议</button>
        <button class="tab" data-t="misc">设置</button>
      </div>

      <div class="pane active" data-p="combat" data-solo="1">
        <div class="sep">战斗规则</div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="godMode"><span>无敌</span></label>
          <label class="chk"><input type="checkbox" data-c="oneShot"><span>一击必杀</span></label>
        </div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noPopups"><span>禁止弹窗</span></label>
          <label class="chk"><input type="checkbox" data-c="noJunk"><span>禁止废牌</span></label>
        </div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noAds"><span>屏蔽广告</span></label>
          <label class="chk" title="出牌不消耗算力"><input type="checkbox" data-c="infEnergy"><span>无限算力</span></label>
        </div>
        <div class="sline">
          <div class="swrap"><input type="range" id="s-dmg" min="1" max="20" step="1"><span class="sval" id="v-dmg">1x</span></div>
          <span>伤害倍率</span>
        </div>

        <div class="sep">即时操作</div>
        <div class="grid2">
          <button class="btn" id="b-win">立即获胜</button>
          <button class="btn" id="b-block">护盾 +999</button>
        </div>
        <div class="grid2">
          <button class="btn" id="b-draw">抽 3 张牌</button>
          <button class="btn" id="b-en">算力 +3</button>
        </div>
        <button class="btn" id="b-clear-fx">清除弹窗和负面效果</button>
      </div>

      <div class="pane" data-p="deck" data-solo="1">
        <div class="sep">卡牌</div>
        <input type="text" id="card-filter" placeholder="搜索卡名或流派">
        <select id="card-sel" hidden></select><div id="cardList" class="options"></div><button class="preview" data-help="card" id="cardPreview"></button>
        <label class="chk"><input type="checkbox" data-c="cardUpgraded"><span>添加升级版（+）</span></label>
        <div class="grid2">
          <button class="btn" id="b-card-hand">加入手牌</button>
          <button class="btn" id="b-card-deck">加入牌组</button>
        </div>
        <button class="btn" id="redeal">立即换牌</button><div id="cardMsg" role="status"></div>

        <div class="sep">遗物</div>
        <select data-help="relic" id="relic-sel"></select>
        <div class="grid2">
          <button class="btn" id="b-add-relic">获得遗物</button>
          <button class="btn" id="b-all-relics">获得全部遗物</button>
        </div>
      </div>

      <div class="pane" data-p="run" data-solo="1">
        <div class="sep">冒险数值</div>
        <div class="row">
          生命<input type="number" id="in-hp" placeholder="生命" value="999">
          <button class="btn" id="b-hp">设定</button>
          <button class="btn" id="b-maxhp">设上限</button>
          <button class="btn" id="b-heal">回满</button>
        </div>
        <div class="row">
          金币<input type="number" id="in-gold" placeholder="金币" value="9999">
          <button class="btn" id="b-gold">设定</button>
          <button class="btn" id="b-g10k">加 1 万</button>
          <button class="btn" id="b-g99k">设为 99999</button>
        </div>

        <div class="row" hidden>当前算力<input type="number" id="val-energy" min="0"><button class="btn" id="set-energy">设定</button></div><div class="row" hidden>基础算力<input type="number" id="val-maxEnergy" min="0"><button class="btn" id="set-maxEnergy">设定</button></div><div class="row" hidden>补全次数<input type="number" id="val-tabs" min="0"><button class="btn" id="set-tabs">设定</button></div><div class="row" hidden>手电筒电量<input type="number" id="val-light" min="0"><button class="btn" id="set-light">设定</button></div><div class="row" hidden>兑换券<input type="number" id="val-tickets" min="0"><button class="btn" id="set-tickets">设定</button></div><div class="row" hidden>杠杆次数<input type="number" id="val-levers" min="0" max="999"><button class="btn" id="set-levers">设定</button></div>
        <div id="chapterExtra" hidden>
          <div class="sep" id="chapterName"></div>
          <div id="chapterHint" style="white-space:pre-line;line-height:1.45;margin-bottom:6px"></div>
          <button class="btn" id="clearMobile">清除界面干扰</button>
          <button class="btn" id="renewPass">访客码续至 30 步</button>
        </div><div id="valueMsg" role="status"></div><div class="sep">地图探索</div>
        <label class="chk"><input type="checkbox" data-c="freezeFoes"><span>敌人停止追击</span></label>
        <label class="chk"><input type="checkbox" data-c="infLight"><span>手电筒电量无限</span></label>
        <div class="grid2">
          <button class="btn" id="b-map">显示全图</button>
          <button class="btn" id="b-gates">打开所有门</button>
        </div>
        <button class="btn" id="b-services">重置商店和事件</button>

        <div class="sep">挑战首领</div>
        <div class="row">
          <select id="boss-sel">
            <optgroup label="第一章">
              <option value="react">一章 · 钩子成瘾蟹</option>
              <option value="kubernetes">一章 · 船长蟹</option>
              <option value="archlinux">一章 · 顺便一提蟹</option>
              <option value="cplusplus">一章 · 未定义行为蟹</option>
              <option value="unsafe">一章 · 裸指针蟹</option>
            </optgroup>
            <optgroup label="第二章">
              <option value="indie">二章 · 独立开发蟹</option>
              <option value="viberust">二章 · 缝合蟹</option>
              <option value="agent">二章 · 飞八分蟹</option>
              <option value="ultraman">二章 · 奥特曼</option>
              <option value="painter">二章 · 黑暗 · 画家蟹</option>
            </optgroup>
            <optgroup label="第三章">
              <option value="tsla">三章 · 线圈蟹与火箭蟹</option>
              <option value="clawd">三章 · 飞八分蟹（400p）</option>
              <option value="hotlist">三章 · 热搜蟹</option>
              <option value="deepfake">三章 · 换脸蟹</option>
              <option value="chief">三章 · 总编蟹</option>
              <option value="alameda">三章 · Alameda 交易战</option>
            </optgroup>
            <optgroup label="第三章 · FTX 大厦">
              <option value="faith">行动 · 信徒蟹</option>
              <option value="captain">行动 · 队长蟹</option>
              <option value="lawyer">行动 · 法务蟹</option>
              <option value="purge">行动 · Alameda 清除系统</option>
            </optgroup>
            <optgroup label="Chapter 4">
              <option value="gradle">[Ch4] Gradle</option>
              <option value="conductor">[Ch4] Conductor</option>
              <option value="reviewer">[Ch4] Reviewer</option>
              <option value="frontend">[Ch4] Senior Frontend</option>
              <option value="leader">[Ch4] Tech Leader</option>
              <option value="ceo">[Ch4] CEO</option>
              <option value="mech">[Ch4] Mecha Ultra Max</option>
            </optgroup>
            <optgroup label="第二章 · 黑暗">
              <option value="madindie">黑暗 · 独立开发蟹（黑暗）</option>
            </optgroup>
          </select>
          <button class="btn" id="b-boss">开战</button>
        </div>
      </div>

      <div class="pane" data-p="effect" data-solo="1">
 <div class="sep">战斗目标</div>
 <select id="target" aria-label="战斗目标"></select>
 <div class="row" data-help="shield">护盾<input id="shield" type="number" min="0" max="999999"><button class="btn" id="shieldSet">设定</button></div>
 <div class="chips" id="current"></div>
 <div class="sep">叠加效果</div>
 <input id="fxQuery" type="text" placeholder="搜索效果名称">
 <div class="options" id="fxList"></div>
 <button class="preview" id="fxPreview" data-help="fx"></button>
 <div class="row">层数<input id="layers" type="number" min="0" max="999"><button class="btn" id="less">−</button><button class="btn" id="more">＋</button><button class="btn" id="layerSet">设定</button><button class="btn" id="clearFx">清除</button></div>
 <div id="fxMsg" role="status"></div>
</div><div class="pane" data-p="library" data-solo="1">
 <div class="sep">当前牌组和手牌</div>
 <input type="text" id="ownedQuery" placeholder="按卡名查找">
 <div class="grid2"><button class="btn" id="b-up-all">全部升级</button><button class="btn" id="b-down-all">全部还原</button></div>
 <div id="owned"></div>
 <button class="btn" id="b-purge">清除牌组中的废牌</button>
 <div id="ownedMsg" role="status"></div>
</div>
<div class="pane" data-p="agi">
        <div class="sep">战斗辅助</div>
        <label class="chk"><input type="checkbox" data-c="agiBattle"><span>显示出牌建议</span></label>
        <label class="chk"><input type="checkbox" data-c="autoBattle"><span>自动战斗</span></label>

        <div class="sep">牌组建议</div>
        <label class="chk"><input type="checkbox" data-c="agi"><span>开启牌组建议</span></label>
        <div class="sub" id="agi-sub">
          <label class="chk"><input type="checkbox" data-c="agiPick"><span>选择卡牌和遗物</span></label>
          <label class="chk"><input type="checkbox" data-c="agiUpgrade"><span>升级卡牌</span></label>
          <label class="chk"><input type="checkbox" data-c="agiRemove"><span>删除和复制卡牌</span></label>
        </div>
      </div>

      <div class="pane" data-p="misc">
        <section id="saveCenter">
        <div class="sep">存档管理</div>
        <div id="saveHome">
          <div class="grid2">
            <button class="btn" id="exportAll" type="button">导出全部</button>
            <button class="btn" id="openSave" type="button">导入存档覆盖</button>
          </div>
          <input id="saveFile" type="file" accept=".json,application/json,text/json,text/plain" hidden>
          <div id="saveContext"></div>
          <button type="button" id="priorCopy" hidden>下载上次覆盖前的备份</button>
        </div>
        <div id="review" hidden>
          <div id="reviewName"></div>
          <div id="selectActions"><button type="button" id="pickAll">全选非空项</button><button id="pickNone" type="button">全不选</button></div>
          <div id="saveItems"></div>
          <div id="saveCount"></div>
          <div class="grid2"><button class="btn" id="cancelSave">取消</button><button class="btn" id="importSave">确认覆盖并刷新</button></div>
        </div>
        <div role="status" id="saveMsg"></div>
      </section>
        <div id="saveEdit" data-solo="1" hidden><select id="saveKey" aria-label="本机存档"></select><div id="saveFields"></div><div class="grid2"><button class="btn" id="saveBackup">导出所选</button><button class="btn" id="saveApply">写入并刷新</button></div><div role="status" id="saveNote"></div></div>
        <div class="sep">画面与速度</div>
        <div class="sline" data-solo="1">
          <div class="swrap"><input type="range" id="s-spd" min="1" max="5" step="0.25"><span class="sval" id="v-spd">1.00x</span></div>
          <span>游戏速度</span>
        </div>
        <label class="chk" data-solo="1"><input type="checkbox" data-c="noDarkness"><span>黑暗中保持全亮</span></label>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noVisualFx"><span>关闭画面特效</span></label>
          <label class="chk"><input type="checkbox" data-c="watermark"><span>显示状态栏</span></label>
        </div>

        <div class="sep">冒险进度</div>
        <div class="grid2" data-solo="1">
          <button class="btn" id="b-codex">解锁图鉴</button>
          <button class="btn" id="b-ach">解锁成就</button>
        </div>
        <button class="btn" id="b-endless" data-solo="1">解锁全部模式</button>

        <div class="grid2" data-solo="1">
          <button class="btn warn" id="b-reset-run">清空全部冒险存档</button>
          <button class="btn warn" id="b-reset-meta">清空永久进度</button>
        </div>
      </div>
    </div>
  </div>`;
}
