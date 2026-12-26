import "./Sidebar.css";
import { useContext, useEffect, useCallback } from "react";
import { MyContext } from "./MyContext";
import { v1 as uuidv1 } from "uuid";
import { useAuth } from "./context/AuthContext";
import { apiFetch } from "./utils/api";



function Sidebar() {
  const {
    allThreads,
    setAllThreads,
    currThreadId,
    setNewChat,
    setPrompt,
    setReply,
    setCurrThreadId,
    setPrevChat,
  } = useContext(MyContext);

  const { checkAuth } = useAuth();

  const getAllThreads = useCallback(async () => {
    try {
      const response = await apiFetch("/api/thread", {
        method: "GET",
      });

      if (response.status === 401) {
        await checkAuth();
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to fetch chat history");
      }

      const data = await response.json();

      // Your backend may return either an array or an object.
      const threads = Array.isArray(data) ? data : data.threads;

      setAllThreads(Array.isArray(threads) ? threads : []);
    } catch (error) {
      console.error("Error fetching threads:", error);
      setAllThreads([]);
    }
  }, [checkAuth, setAllThreads]);

  useEffect(() => {
    getAllThreads();
  }, [getAllThreads, currThreadId]);

  const createNewChat = () => {
    setNewChat(true);
    setPrompt("");
    setReply(null);
    setCurrThreadId(uuidv1());
    setPrevChat([]);
  };

  const changeThread = async (newThreadId) => {
    try {
      const response = await apiFetch(`/api/thread/${newThreadId}`, {
        method: "GET",
      });

      if (response.status === 401) {
        await checkAuth();
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to load conversation");
      }

      const data = await response.json();

      setCurrThreadId(newThreadId);
      setPrevChat(data);
      setNewChat(false);
      setReply(null);
    } catch (error) {
      console.error("Error changing thread:", error);
    }
  };

  const deleteThread = async (threadId) => {
    try {
      const response = await apiFetch(`/api/thread/${threadId}`, {
        method: "DELETE",
      });

      if (response.status === 401) {
        await checkAuth();
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to delete conversation");
      }

      setAllThreads((prev) =>
        prev.filter((thread) => thread.threadId !== threadId),
      );

      if (threadId === currThreadId) {
        createNewChat();
      }
    } catch (error) {
      console.error("Error deleting thread:", error);
    }
  };

  return (
    <section className="sidebar">
      <button onClick={createNewChat}>
        <img
          src="/src/assets/blacklogo.png"
          alt="SigmaGPT logo"
          className="logo"
        />
        <span>
          <i className="fa-solid fa-pen-to-square"></i>
        </span>
      </button>

      <ul className="history">
        {allThreads?.map((thread) => (
          <li
            key={thread.threadId}
            onClick={() => changeThread(thread.threadId)}
            className={thread.threadId === currThreadId ? "highlighted" : ""}
          >
            {thread.title}

            <i
              className="fa-solid fa-trash"
              onClick={(e) => {
                e.stopPropagation();
                deleteThread(thread.threadId);
              }}
            ></i>
          </li>
        ))}
      </ul>

      <div className="sign">
        <p>By Pranav Ambre</p>
      </div>
    </section>
  );
}

export default Sidebar;
